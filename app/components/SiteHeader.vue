<script setup lang="ts">
import { useBodyScrollLock } from "reka-ui";

// The cart only exists with Shopify; direct sales go from the product straight to /checkout.
const hasCart: boolean = import.meta.env.USE_SHOPIFY;
const cart = useCartStore();
const {
  items,
  itemCount: cartCount,
  isOpen: cartOpen,
  isEmpty,
  subtotal,
  freeShippingThreshold,
  amountToFreeShipping,
  hasFreeShipping,
  freeShippingProgress,
  total,
  totalExclVat,
  vat,
  isSyncing,
  shipping,
  error: cartError,
} = storeToRefs(cart);
const cartItems = computed(
  () => `${cartCount.value} ${cartCount.value === 1 ? "item" : "items"}`,
);

const menuOpen = ref(false);

const checkingOut = ref(false);
async function checkout() {
  checkingOut.value = true;
  try {
    await cart.checkout(); // navigates away on success
  } catch (e) {
    console.error(e);
    cartError.value = "We couldn't start checkout. Please try again.";
  } finally {
    checkingOut.value = false;
  }
}

const cartClose = useTemplateRef<ComponentPublicInstance>("cartClose");

// Only one drawer at a time: opening either closes the other.
watch(cartOpen, async (open) => {
  if (!open) return;
  menuOpen.value = false;
  // Vaul cancels Reka's open auto-focus, so move focus into the modal ourselves.
  await nextTick();
  (cartClose.value?.$el as HTMLElement | undefined)?.focus();
});
watch(menuOpen, (open) => open && (cartOpen.value = false));

// Reka's lock (shared with Nuxt UI overlays) pads for the scrollbar and restores on unmount.
// Client-only: it keeps a module-level registry that SSR would never clean up.
if (import.meta.client) {
  const scrollLocked = useBodyScrollLock();
  watch(menuOpen, (open) => (scrollLocked.value = open));
}
</script>

<template>
  <!-- overflow-clip keeps the grid's breakout lines from spilling past the header.
       pointer-events-auto: the scroll lock sets body pointer-events to none, the header must stay usable. -->
  <header
    class="grid-layout pointer-events-auto sticky top-0 z-50 overflow-clip border-b bg-paper font-heading text-primary"
  >
    <div class="flex h-16 min-w-0 items-center lg:h-auto lg:items-stretch">
      <UButton
        to="/"
        aria-label="Roasted Positivity Club home"
        class="shrink-0 lg:flex lg:items-center lg:pr-6"
      >
        <img src="/RPC logo-05.svg" alt="" class="h-5 w-auto lg:h-6" />
      </UButton>

      <nav aria-label="Main" class="hidden lg:block lg:border-l lg:py-2">
        <ul class="flex">
          <li v-for="link in navLinks" :key="link.to">
            <UButton
              :to="link.to"
              variant="nav"
              class="px-6 py-3.5 text-md whitespace-nowrap uppercase"
            >
              {{ link.label }}
            </UButton>
          </li>
        </ul>
      </nav>

      <!-- Full-bleed cell: stretches to the row height and, from lg, runs through the breakout track
           (-mr = --breakout) so its right edge is the page's right grid line. The button fills it. -->
      <div
        v-if="hasCart"
        class="ml-auto self-stretch lg:-mr-(--breakout) lg:border-l"
      >
        <!-- Modal (unlike the menu): Reka adds the backdrop, Escape, focus trap and the shared scroll lock.
             It sets body pointer-events to none, so the overlay needs pointer-events-auto or clicks fall through to the header. -->
        <UDrawer
          v-model:open="cartOpen"
          direction="right"
          :handle="false"
          title="Cart"
          :description="`${cartItems} in your cart`"
          :ui="{
            overlay: 'pointer-events-auto fixed inset-0 z-50 bg-primary/20',
            content:
              'fixed inset-y-0 right-0 z-50 flex w-full flex-col bg-paper font-heading text-primary shadow sm:max-w-md sm:border-l',
            container: 'flex flex-1 flex-col',
            header:
              'flex h-16 shrink-0 items-center justify-between border-b px-4 sm:px-6 lg:h-17',
            title: 'text-display-xs',
            description: 'sr-only',
            body: 'flex flex-1 flex-col overflow-y-auto px-4 sm:px-6',
            footer: 'shrink-0 border-t px-4 py-6 sm:px-6',
          }"
        >
          <UButton
            variant="nav"
            :aria-label="`Cart, ${cartItems}`"
            class="flex size-full items-center justify-center px-2 text-md whitespace-nowrap uppercase tabular-nums lg:px-6"
          >
            Cart | {{ cartCount }}
          </UButton>

          <template #close>
            <UButton
              ref="cartClose"
              variant="nav"
              class="-mr-2 px-2 py-2 text-md"
            >
              Close
            </UButton>
          </template>

          <template #body>
            <!-- Free shipping notice: full-bleed under the drawer header, split off by the default border. -->
            <div class="-mx-4 border-b px-4 py-4 sm:-mx-6 sm:px-6">
              <p aria-live="polite" class="text-md">
                <template v-if="isEmpty">
                  Free shipping on orders of
                  <span class="tabular-nums">{{
                    formatPrice(freeShippingThreshold)
                  }}</span>+
                </template>
                <template v-else-if="hasFreeShipping">
                  Good friend move. Shipping's on us
                  <span aria-hidden="true">🥳</span>
                </template>
                <!-- Previous copy, kept for later:
                <template v-else>
                  Add
                  <span class="tabular-nums">{{
                    formatPrice(amountToFreeShipping)
                  }}</span>
                  more for free shipping
                </template>
                -->
                <!-- "Second bag" assumes AED 89 bags: two clear the AED 150 threshold. Emoji hidden from screen readers. -->
                <template v-else>
                  Got a coffee buddy? Grab them a bag and shipping's on us
                  <span aria-hidden="true">🎁</span>
                </template>
              </p>
              <div
                v-if="!isEmpty"
                aria-hidden="true"
                class="mt-3 h-1 bg-primary/15"
              >
                <div
                  class="h-full w-full origin-left transition-[transform,background-color] duration-300 ease-out motion-reduce:transition-colors"
                  :class="hasFreeShipping ? 'bg-accent-001' : 'bg-primary'"
                  :style="{
                    transform: `scaleX(${freeShippingProgress / 100})`,
                  }"
                />
              </div>
            </div>

            <div
              v-if="isEmpty"
              class="flex flex-1 flex-col items-center justify-center gap-2 text-center"
            >
              <p class="text-xl">Your cart is empty.</p>
              <!-- The cart can be empty because of the error: an item that sold out never makes it in. -->
              <p
                v-if="cartError"
                role="alert"
                class="font-sans text-md text-accent-003"
              >
                {{ cartError }}
              </p>
              <p v-else class="font-sans text-md">
                Items you add will show up here.
              </p>
            </div>

            <ul v-else>
              <li
                v-for="item in items"
                :key="item.variantId"
                class="flex flex-col gap-3 border-b py-6"
              >
                <div class="flex items-start justify-between gap-4">
                  <div>
                    <p class="text-lg">{{ item.name }}</p>
                    <p class="font-sans text-xs tracking-wider uppercase">
                      {{ item.subtitle }}
                    </p>
                  </div>
                  <p class="text-lg whitespace-nowrap tabular-nums">
                    {{ formatPrice(item.price * item.quantity) }}
                  </p>
                </div>

                <div class="flex items-center justify-between gap-4">
                  <div class="flex items-center border">
                    <UButton
                      variant="nav"
                      :aria-label="`Decrease quantity of ${item.name}`"
                      class="px-3 py-1 text-lg transition-invert active:scale-[0.97]"
                      @click="
                        cart.updateQuantity(item.variantId, item.quantity - 1)
                      "
                    >
                      −
                    </UButton>
                    <span
                      class="min-w-8 text-center text-md tabular-nums"
                      aria-live="polite"
                    >
                      <span class="sr-only">Quantity </span>{{ item.quantity }}
                    </span>
                    <UButton
                      variant="nav"
                      :aria-label="`Increase quantity of ${item.name}`"
                      class="px-3 py-1 text-lg transition-invert active:scale-[0.97]"
                      @click="
                        cart.updateQuantity(item.variantId, item.quantity + 1)
                      "
                    >
                      +
                    </UButton>
                  </div>
                  <p class="font-sans text-xs tabular-nums">
                    {{ formatPrice(item.price) }} each
                  </p>
                  <UButton
                    variant="nav"
                    :aria-label="`Remove ${item.name} from cart`"
                    class="-mr-2 px-2 py-1 text-md transition-invert active:scale-[0.97]"
                    @click="cart.removeItem(item.variantId)"
                  >
                    Remove
                  </UButton>
                </div>
              </li>
            </ul>
          </template>

          <template v-if="!isEmpty" #footer>
            <!-- Figures come from Shopify's cart.cost; dimmed while an edit is still syncing. -->
            <dl
              class="flex flex-col gap-2 text-md transition-opacity"
              :class="isSyncing && 'opacity-50'"
              :aria-busy="isSyncing"
            >
              <div class="flex items-baseline justify-between">
                <dt>Items</dt>
                <dd class="tabular-nums">{{ formatPrice(subtotal) }}</dd>
              </div>
              <div class="flex items-baseline justify-between">
                <dt>Shipping</dt>
                <dd class="tabular-nums">
                  {{ shipping === 0 ? "Free" : formatPrice(shipping) }}
                </dd>
              </div>
              <!-- Prices include 5% VAT: these lines split the total, they don't add to it. -->
              <div
                class="mt-2 flex items-baseline justify-between border-t pt-4"
              >
                <dt>Subtotal (excl. VAT)</dt>
                <dd class="tabular-nums">{{ formatPrice(totalExclVat) }}</dd>
              </div>
              <div class="flex items-baseline justify-between">
                <dt>VAT (5%)</dt>
                <dd class="tabular-nums">{{ formatPrice(vat) }}</dd>
              </div>
              <div
                class="mt-2 flex items-baseline justify-between border-t pt-4 text-lg font-medium"
              >
                <dt>Total (incl. VAT)</dt>
                <dd class="tabular-nums">{{ formatPrice(total) }}</dd>
              </div>
            </dl>
            <p
              v-if="cartError"
              role="alert"
              class="mt-4 font-sans text-sm text-accent-003"
            >
              {{ cartError }}
            </p>
            <UButton
              variant="cta"
              class="mt-6 w-full disabled:pointer-events-none disabled:opacity-50"
              :disabled="checkingOut"
              @click="checkout"
            >
              {{ checkingOut ? "Opening checkout…" : "Checkout" }}
            </UButton>
          </template>
        </UDrawer>
      </div>

      <!-- Mobile menu. Non-modal so the header (hamburger, cart) stays clickable while it is open.
           Portalled into #__nuxt (Nuxt UI makes it `isolate`) so the header's z-50 stacks above the drawer's z-40. -->
      <UDrawer
        v-model:open="menuOpen"
        portal="#__nuxt"
        direction="top"
        :modal="false"
        :overlay="false"
        :handle="false"
        title="Menu"
        description="Site navigation"
        :ui="{
          content:
            'pointer-events-auto grid-layout fixed inset-x-0 top-0 z-40 border-b bg-paper pt-16 font-heading text-primary shadow lg:hidden',
        }"
      >
        <UButton
          :aria-label="menuOpen ? 'Close menu' : 'Open menu'"
          class="relative -mr-2 grid size-10 shrink-0 place-items-center lg:hidden"
          :class="{ 'ml-auto': !hasCart }"
        >
          <span
            class="absolute h-[1.5px] w-6 bg-current transition-transform duration-200 ease-in-out motion-reduce:transition-none"
            :class="menuOpen ? 'rotate-45' : '-translate-y-1'"
          />
          <span
            class="absolute h-[1.5px] w-6 bg-current transition-transform duration-200 ease-in-out motion-reduce:transition-none"
            :class="menuOpen ? '-rotate-45' : 'translate-y-1'"
          />
        </UButton>

        <template #content>
          <nav aria-label="Main" class="py-4">
            <ul>
              <li v-for="link in navLinks" :key="link.to">
                <UButton
                  :to="link.to"
                  variant="nav"
                  class="-mx-2 px-2 py-3 text-md uppercase"
                  @click="menuOpen = false"
                >
                  {{ link.label }}
                </UButton>
              </li>
            </ul>
          </nav>
        </template>
      </UDrawer>
    </div>
  </header>
</template>
