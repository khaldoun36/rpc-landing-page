// Persists cart items (not drawer state) in localStorage. Client-only, and restored on `app:mounted`,
// i.e. after hydration, so the first client render matches the server's empty cart: no hydration mismatch.
const KEY = "rpc:cart";

const isCartItem = (v: unknown): v is CartItem => {
  const i = v as CartItem;
  return (
    typeof i === "object" &&
    i !== null &&
    typeof i.id === "string" &&
    typeof i.name === "string" &&
    typeof i.subtitle === "string" &&
    Number.isInteger(i.price) &&
    i.price >= 0 &&
    Number.isInteger(i.quantity) &&
    i.quantity >= 1 &&
    (i.image === undefined || typeof i.image === "string")
  );
};

/** Saved items, keeping only valid entries; [] if storage is unavailable, empty or corrupted. */
const read = (): CartItem[] => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter(isCartItem) : [];
  } catch {
    return [];
  }
};

export default defineNuxtPlugin((nuxtApp) => {
  const cart = useCartStore();

  nuxtApp.hook("app:mounted", () => {
    cart.items = read();

    watch(
      () => cart.items,
      (items) => {
        try {
          localStorage.setItem(KEY, JSON.stringify(items));
        } catch {
          // Storage full or blocked (e.g. some private modes): the cart still works for this visit.
        }
      },
      { deep: true },
    );

    // Another tab changed the cart (or cleared all storage: key is null). Writing the same value back from
    // the watch above does not fire another storage event, so tabs can't ping-pong.
    window.addEventListener("storage", (event) => {
      if (event.key === KEY || event.key === null) cart.items = read();
    });
  });
});
