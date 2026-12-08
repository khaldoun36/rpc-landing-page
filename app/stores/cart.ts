export interface CartItem {
  id: string;
  name: string;
  /** Variant info shown under the name, e.g. "House Blend · 250g". */
  subtitle: string;
  /** Unit price in fils (1/100 AED), kept as an integer so totals never pick up float errors. */
  price: number;
  quantity: number;
  image?: string;
}

export type CartProduct = Omit<CartItem, "quantity">;

/** Free shipping from AED 150, in fils like every other price. */
const FREE_SHIPPING_THRESHOLD = 15000;

// Starts empty on server and client alike (no localStorage read here), so hydration always matches.
export const useCartStore = defineStore("cart", () => {
  const items = ref<CartItem[]>([]);
  const isOpen = ref(false);

  const itemCount = computed(() =>
    items.value.reduce((sum, item) => sum + item.quantity, 0),
  );
  const subtotal = computed(() =>
    items.value.reduce((sum, item) => sum + item.price * item.quantity, 0),
  );
  const isEmpty = computed(() => items.value.length === 0);

  const amountToFreeShipping = computed(() =>
    Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal.value),
  );
  const hasFreeShipping = computed(
    () => subtotal.value >= FREE_SHIPPING_THRESHOLD,
  );
  const freeShippingProgress = computed(() =>
    Math.min(100, (subtotal.value / FREE_SHIPPING_THRESHOLD) * 100),
  );

  function addItem(product: CartProduct, quantity = 1) {
    const existing = items.value.find((item) => item.id === product.id);
    if (existing) existing.quantity += quantity;
    else items.value.push({ ...product, quantity });
  }

  function updateQuantity(id: string, quantity: number) {
    if (quantity <= 0) return removeItem(id);
    const item = items.value.find((item) => item.id === id);
    if (item) item.quantity = quantity;
  }

  function removeItem(id: string) {
    items.value = items.value.filter((item) => item.id !== id);
  }

  function clearCart() {
    items.value = [];
  }

  return {
    items,
    isOpen,
    itemCount,
    subtotal,
    isEmpty,
    freeShippingThreshold: FREE_SHIPPING_THRESHOLD,
    amountToFreeShipping,
    hasFreeShipping,
    freeShippingProgress,
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
  };
});
