// Shared cart state for the header button, the cart drawer and product CTAs.
// shortcut: only a count, no line items yet; replace with real lines (product, qty, price) when checkout exists.
export function useCart() {
  const count = useState("cart-count", () => 0);
  const isOpen = useState("cart-open", () => false);

  function add() {
    count.value++;
    isOpen.value = true;
  }

  return { count, isOpen, add };
}
