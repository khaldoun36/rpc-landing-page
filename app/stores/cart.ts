export interface CartItem {
  /** Shopify variant ID (gid://shopify/ProductVariant/…); one cart line per variant. */
  variantId: string;
  name: string;
  /** Variant info shown under the name, e.g. "House Blend · 250g". */
  subtitle: string;
  /** Unit price in fils (1/100 AED), kept as an integer so totals never pick up float errors. */
  price: number;
  quantity: number;
  image?: string;
}

export type CartProduct = Omit<CartItem, "quantity">;

/** Free shipping from AED 150, in fils like every other price. Must match the free rate in Shopify's shipping settings. */
const FREE_SHIPPING_THRESHOLD = 15000;

const CART_FIELDS = `
  fragment CartFields on Cart {
    id
    cost { subtotalAmount { amount } totalAmount { amount } }
    lines(first: 100) {
      nodes {
        id
        quantity
        merchandise {
          ... on ProductVariant {
            id
            price { amount }
            product { title }
            selectedOptions { name value }
          }
        }
      }
    }
  }`;
const PAYLOAD = `{ cart { ...CartFields } userErrors { field message } }`;
const CART_QUERY = `query Cart($id: ID!) { cart(id: $id) { ...CartFields } } ${CART_FIELDS}`;
const CART_CREATE = `mutation CartCreate($lines: [CartLineInput!]!) {
  cartCreate(input: { lines: $lines }) ${PAYLOAD} } ${CART_FIELDS}`;
const LINES_ADD = `mutation CartLinesAdd($cartId: ID!, $lines: [CartLineInput!]!) {
  cartLinesAdd(cartId: $cartId, lines: $lines) ${PAYLOAD} } ${CART_FIELDS}`;
const LINES_UPDATE = `mutation CartLinesUpdate($cartId: ID!, $lines: [CartLineUpdateInput!]!) {
  cartLinesUpdate(cartId: $cartId, lines: $lines) ${PAYLOAD} } ${CART_FIELDS}`;
const LINES_REMOVE = `mutation CartLinesRemove($cartId: ID!, $lineIds: [ID!]!) {
  cartLinesRemove(cartId: $cartId, lineIds: $lineIds) ${PAYLOAD} } ${CART_FIELDS}`;

// Shopify only returns shipping rates for a cart with an address (country and emirate at least). An address on the
// real cart would pre-fill checkout, so a separate throwaway cart with the same lines asks for them instead.
// Assumes one rate for the whole UAE: Dubai stands in for every emirate.
const SHIPPING_QUOTE = `mutation ShippingQuote($lines: [CartLineInput!]!) {
  cartCreate(input: {
    lines: $lines
    delivery: { addresses: [{ selected: true, address: { deliveryAddress: { countryCode: AE, provinceCode: "DU", city: "Dubai" } } }] }
  }) {
    cart { deliveryGroups(first: 5) { nodes { deliveryOptions { estimatedCost { amount } } } } }
    userErrors { message }
  }
}`;

interface ShopifyCart {
  id: string;
  cost: { subtotalAmount: { amount: string }; totalAmount: { amount: string } };
  lines: {
    nodes: {
      id: string;
      quantity: number;
      merchandise: {
        id: string;
        price: { amount: string };
        product: { title: string };
        selectedOptions: { name: string; value: string }[];
      };
    }[];
  };
}
type CartPayload = {
  cart: ShopifyCart | null;
  userErrors: { field: string[] | null; message: string }[];
};
type LineInput = { merchandiseId: string; quantity: number };

// Starts empty on server and client alike, so hydration always matches; app/plugins/cart-storage.client.ts
// restores the saved items and cart ID after mount, then calls refresh().
//
// Edits change `items` at once (the drawer stays instant), then sync() brings the Shopify cart in line with them.
// Once no edit is pending, the Shopify cart replaces `items` and `cost`: Shopify is the source of truth.
export const useCartStore = defineStore("cart", () => {
  const shopify = useShopify();

  const items = ref<CartItem[]>([]);
  const isOpen = ref(false);
  /** Shopify cart ID, persisted next to the items. */
  const cartId = ref<string | null>(null);
  /** Shopify's cart.cost in fils; null until the first Shopify response. */
  const cost = ref<{ subtotal: number; total: number } | null>(null);
  const isSyncing = ref(false);
  const error = ref<string | null>(null);
  /** Shopify's cheapest shipping rate for the cart, in fils; null when unknown (empty cart, no rate, error). */
  const shipping = ref<number | null>(null);
  const isQuoting = ref(false);

  const itemCount = computed(() =>
    items.value.reduce((sum, item) => sum + item.quantity, 0),
  );
  // Shopify's figures; the local sum only fills in before the first response.
  const subtotal = computed(
    () =>
      cost.value?.subtotal ??
      items.value.reduce((sum, item) => sum + item.price * item.quantity, 0),
  );
  // cart.cost leaves shipping to checkout, so the quoted rate is added here; prices already include 5% VAT.
  const total = computed(
    () => (cost.value?.total ?? subtotal.value) + (shipping.value ?? 0),
  );
  const isEmpty = computed(() => items.value.length === 0);

  // A getter (not a plain returned value) so dev hot updates swap it in like the others.
  const freeShippingThreshold = computed(() => FREE_SHIPPING_THRESHOLD);
  const amountToFreeShipping = computed(() =>
    Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal.value),
  );
  const hasFreeShipping = computed(
    () => subtotal.value >= FREE_SHIPPING_THRESHOLD,
  );
  const freeShippingProgress = computed(() =>
    Math.min(100, (subtotal.value / FREE_SHIPPING_THRESHOLD) * 100),
  );
  // Splits the total, never adds to it.
  const vatBreakdown = computed(() => splitVat(total.value));
  const totalExclVat = computed(() => vatBreakdown.value.net);
  const vat = computed(() => vatBreakdown.value.vat);

  // ---- Shopify sync ----

  /** Last cart Shopify returned; push() diffs against it. Not persisted. */
  let remote: ShopifyCart | null = null;
  let dirty = false;
  let running: Promise<void> | null = null;

  function apply(cart: ShopifyCart | null) {
    remote = cart;
    cartId.value = cart?.id ?? null;
    cost.value = cart && {
      subtotal: toFils(cart.cost.subtotalAmount.amount),
      total: toFils(cart.cost.totalAmount.amount),
    };
    items.value = (cart?.lines.nodes ?? []).map((line) => ({
      variantId: line.merchandise.id,
      name: line.merchandise.product.title,
      subtitle: variantSubtitle(line.merchandise.selectedOptions),
      price: toFils(line.merchandise.price.amount),
      quantity: line.quantity,
    }));
    quoteShipping();
  }

  let quoteRun = 0;
  async function quoteShipping() {
    const run = ++quoteRun; // only the latest quote may write, so a slow answer can't overwrite a newer one
    const lines = items.value.map((item) => ({
      merchandiseId: item.variantId,
      quantity: item.quantity,
    }));
    if (!lines.length) {
      shipping.value = null;
      isQuoting.value = false;
      return;
    }
    isQuoting.value = true;
    try {
      const { cartCreate } = await shopify<{
        cartCreate: {
          cart: {
            deliveryGroups: {
              nodes: {
                deliveryOptions: { estimatedCost: { amount: string } }[];
              }[];
            };
          } | null;
        };
      }>(SHIPPING_QUOTE, { lines });
      if (run !== quoteRun) return;
      // One group per shipment; the cheapest option of each, summed.
      const fees = (cartCreate.cart?.deliveryGroups.nodes ?? []).map((group) =>
        Math.min(
          ...group.deliveryOptions.map((o) => toFils(o.estimatedCost.amount)),
        ),
      );
      shipping.value =
        fees.length && fees.every(Number.isFinite)
          ? fees.reduce((a, b) => a + b, 0)
          : null;
    } catch (e) {
      console.error(e);
      if (run === quoteRun) shipping.value = null;
    } finally {
      if (run === quoteRun) isQuoting.value = false;
    }
  }

  async function createCart(lines: LineInput[]) {
    if (!lines.length) return null;
    const { cartCreate } = await shopify<{ cartCreate: CartPayload }>(
      CART_CREATE,
      { lines },
    );
    assertNoUserErrors(cartCreate.userErrors);
    return cartCreate.cart;
  }

  /** Runs a cart-lines mutation. Returns null when Shopify no longer has the cart (expired or checked out):
   *  it then answers with a userError on `cartId` (plus an unrelated empty cart), not with `cart: null`. */
  async function mutate(query: string, variables: object) {
    const data = await shopify<Record<string, CartPayload>>(query, {
      cartId: cartId.value,
      ...variables,
    });
    const payload = Object.values(data)[0]!;
    if (
      !payload.cart ||
      payload.userErrors.some((e) => e.field?.includes("cartId"))
    )
      return null;
    assertNoUserErrors(payload.userErrors);
    return payload.cart;
  }

  /** Makes the Shopify cart match `items` with as few mutations as possible. */
  async function push(): Promise<ShopifyCart | null> {
    const wanted: LineInput[] = items.value.map((item) => ({
      merchandiseId: item.variantId,
      quantity: item.quantity,
    }));
    let cart = cartId.value
      ? (remote ??
        (await shopify<{ cart: ShopifyCart | null }>(CART_QUERY, {
          id: cartId.value,
        }).then((d) => d.cart)))
      : null;
    if (!cart) return createCart(wanted);

    const lineFor = new Map(
      cart.lines.nodes.map((line) => [line.merchandise.id, line]),
    );
    const add = wanted.filter((w) => !lineFor.has(w.merchandiseId));
    const update = wanted.flatMap((w) => {
      const line = lineFor.get(w.merchandiseId);
      return line && line.quantity !== w.quantity
        ? [{ id: line.id, quantity: w.quantity }]
        : [];
    });
    const remove = cart.lines.nodes
      .filter((l) => !wanted.some((w) => w.merchandiseId === l.merchandise.id))
      .map((l) => l.id);

    if (remove.length) cart = await mutate(LINES_REMOVE, { lineIds: remove });
    if (cart && update.length)
      cart = await mutate(LINES_UPDATE, { lines: update });
    if (cart && add.length) cart = await mutate(LINES_ADD, { lines: add });
    // The stored cart expired mid-session: start a new one with everything in the drawer.
    return cart ?? createCart(wanted);
  }

  /** Queues a push. Edits made while one runs are folded into the next push, so rapid clicks can't race. */
  function sync() {
    dirty = true;
    running ??= (async () => {
      isSyncing.value = true;
      try {
        while (dirty) {
          dirty = false;
          const cart = await push();
          remote = cart;
          cartId.value = cart?.id ?? null;
          if (!dirty) apply(cart);
        }
        error.value = null;
      } catch (e) {
        console.error(e);
        error.value = "We couldn't update your cart. Please try again.";
        dirty = false;
        // Some mutations may have landed before the failure, so `remote` can be stale: re-read the cart and
        // show what Shopify actually has. If that fails too (offline), keep the local items; the next edit retries.
        remote = null;
        if (cartId.value)
          await shopify<{ cart: ShopifyCart | null }>(CART_QUERY, {
            id: cartId.value,
          })
            .then((d) => apply(d.cart))
            .catch(() => {});
      } finally {
        isSyncing.value = false;
        running = null;
      }
    })();
    return running;
  }

  /** Re-reads the stored cart from Shopify (page load, another tab). A cart Shopify no longer has is cleared:
   *  usually it was checked out, and bought items must not come back. The next add creates a new cart. */
  async function refresh() {
    remote = null;
    if (!cartId.value) {
      if (items.value.length) await sync();
      return;
    }
    try {
      const { cart } = await shopify<{ cart: ShopifyCart | null }>(CART_QUERY, {
        id: cartId.value,
      });
      apply(cart);
    } catch (e) {
      console.error(e);
      error.value = "We couldn't load your cart. Please refresh the page.";
    }
  }

  /** Waits for pending edits, then sends the shopper to a freshly fetched checkoutUrl. */
  async function checkout() {
    await running;
    if (!cartId.value || error.value) return;
    const { cart } = await shopify<{ cart: { checkoutUrl: string } | null }>(
      `query Checkout($id: ID!) { cart(id: $id) { checkoutUrl } }`,
      { id: cartId.value },
    );
    if (!cart) {
      apply(null);
      error.value = "Your cart expired. Please add your items again.";
      return;
    }
    window.location.assign(cart.checkoutUrl);
  }

  // ---- Edits (instant locally, then synced) ----

  function addItem(product: CartProduct, quantity = 1) {
    const existing = items.value.find(
      (item) => item.variantId === product.variantId,
    );
    if (existing) existing.quantity += quantity;
    else items.value.push({ ...product, quantity });
    sync();
  }

  function updateQuantity(variantId: string, quantity: number) {
    if (quantity <= 0) return removeItem(variantId);
    const item = items.value.find((item) => item.variantId === variantId);
    if (item) item.quantity = quantity;
    sync();
  }

  function removeItem(variantId: string) {
    items.value = items.value.filter((item) => item.variantId !== variantId);
    sync();
  }

  function clearCart() {
    items.value = [];
    sync();
  }

  return {
    items,
    isOpen,
    cartId,
    isSyncing,
    isQuoting,
    error,
    shipping,
    itemCount,
    subtotal,
    isEmpty,
    freeShippingThreshold,
    amountToFreeShipping,
    hasFreeShipping,
    freeShippingProgress,
    total,
    totalExclVat,
    vat,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    refresh,
    checkout,
  };
});

// Hot-swap the store in dev; without this an open tab keeps the old instance and new fields read as undefined.
if (import.meta.hot) {
  import.meta.hot.accept(acceptHMRUpdate(useCartStore, import.meta.hot));
}
