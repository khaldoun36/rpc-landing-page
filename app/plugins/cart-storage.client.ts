// Persists cart items and the Shopify cart ID (not drawer state) in localStorage. Client-only, and restored on
// `app:mounted`, i.e. after hydration, so the first client render matches the server's empty cart: no hydration
// mismatch. After restoring, the store re-reads the cart from Shopify, which has the final say.
const KEY = "rpc:cart";
const ID_KEY = "rpc:cart:id";

const isCartItem = (v: unknown): v is CartItem => {
  const i = v as CartItem;
  return (
    typeof i === "object" &&
    i !== null &&
    typeof i.variantId === "string" &&
    i.variantId.startsWith("gid://shopify/ProductVariant/") &&
    typeof i.name === "string" &&
    typeof i.subtitle === "string" &&
    Number.isInteger(i.price) &&
    i.price >= 0 &&
    Number.isInteger(i.quantity) &&
    i.quantity >= 1
  );
};

/** Saved items, keeping only valid entries; [] if storage is unavailable, empty or corrupted.
 *  Items saved before the Shopify switch have no variantId and are dropped. */
const readItems = (): CartItem[] => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isCartItem) : [];
  } catch {
    return [];
  }
};

const readId = (): string | null => {
  try {
    const id = localStorage.getItem(ID_KEY);
    return id?.startsWith("gid://shopify/Cart/") ? id : null;
  } catch {
    return null;
  }
};

export default defineNuxtPlugin((nuxtApp) => {
  // No cart while Shopify is off; restoring one would also call a Shopify that isn't configured.
  if (!useRuntimeConfig().public.useShopify) return;
  const cart = useCartStore();

  const restore = () => {
    cart.items = readItems();
    cart.cartId = readId();
    cart.refresh();
  };

  nuxtApp.hook("app:mounted", () => {
    restore();

    watch(
      () => [cart.items, cart.cartId] as const,
      ([items, id]) => {
        try {
          localStorage.setItem(KEY, JSON.stringify(items));
          if (id) localStorage.setItem(ID_KEY, id);
          else localStorage.removeItem(ID_KEY);
        } catch {
          // Storage full or blocked (e.g. some private modes): the cart still works for this visit.
        }
      },
      { deep: true },
    );

    // Another tab changed the cart (or cleared all storage: key is null). Writing the same value back from
    // the watch above does not fire another storage event, so tabs can't ping-pong.
    window.addEventListener("storage", (event) => {
      if (event.key === KEY || event.key === ID_KEY || event.key === null)
        restore();
    });
  });
});
