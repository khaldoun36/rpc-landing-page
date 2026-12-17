// Persists cart items and the Shopify cart ID (not drawer state) in localStorage. Client-only, and restored on
// `app:mounted`, i.e. after hydration, so the first client render matches the server's empty cart: no hydration
// mismatch. After restoring, the store re-reads the cart from Shopify, which has the final say.
// Other open tabs follow along through the `storage` event, by copying what was saved and nothing more.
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
  if (!import.meta.env.USE_SHOPIFY) return;
  const cart = useCartStore();

  nuxtApp.hook("app:mounted", () => {
    cart.mirror(readItems(), readId());
    cart.refresh();

    // True while this tab copies another tab's change, so that the copy isn't saved straight back.
    let mirroring = false;
    watch(
      () => [JSON.stringify(cart.items), cart.cartId] as const,
      ([items, id]) => {
        if (mirroring) return;
        try {
          localStorage.setItem(KEY, items);
          if (id) localStorage.setItem(ID_KEY, id);
          else localStorage.removeItem(ID_KEY);
        } catch {
          // Storage full or blocked (e.g. some private modes): the cart still works for this visit.
        }
      },
      // The save runs inside the change that caused it; a later flush couldn't tell `mirroring` changes apart.
      { flush: "sync" },
    );

    // Another tab changed the cart (or cleared all storage: key is null). This tab copies it and does nothing
    // else: no Shopify request, nothing saved. A tab that answers a change with a request and a save of its own
    // sets the other tabs off again, and with three tabs open one click became thousands of requests.
    window.addEventListener("storage", (event) => {
      if (event.key !== KEY && event.key !== ID_KEY && event.key !== null)
        return;
      mirroring = true;
      cart.mirror(readItems(), readId());
      mirroring = false;
    });
  });
});
