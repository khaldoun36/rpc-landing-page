<script setup lang="ts">
import { useBodyScrollLock } from "reka-ui";

const links = [
  { label: "Home", to: "/" },
  { label: "How It Started", to: "/our-story" },
  { label: "Your Stories", to: "/stories" },
];

const { count: cartCount, isOpen: cartOpen } = useCart();
const cartItems = computed(
  () => `${cartCount.value} ${cartCount.value === 1 ? "item" : "items"}`,
);

const menuOpen = ref(false);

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
          <li v-for="link in links" :key="link.to">
            <UButton
              :to="link.to"
              variant="nav"
              class="px-6 py-3 text-lg whitespace-nowrap"
            >
              {{ link.label }}
            </UButton>
          </li>
        </ul>
      </nav>

      <!-- Desktop: negative margin = the button's padding, so the cart text ends on the content edge like the page content. -->
      <div class="ml-auto lg:-mr-6 lg:border-l lg:py-2">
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
            body: 'flex flex-1 flex-col items-center justify-center gap-2 px-4 text-center sm:px-6',
          }"
        >
          <UButton
            variant="nav"
            :aria-label="`Cart, ${cartItems}`"
            class="px-2 py-2 text-md whitespace-nowrap lg:px-6 lg:py-3 lg:text-lg"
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
            <!-- shortcut: the cart state is only a count, so there are no line items to list yet. -->
            <p class="text-xl">
              {{
                cartCount === 0
                  ? "Your cart is empty."
                  : `${cartItems} in your cart.`
              }}
            </p>
            <p v-if="cartCount === 0" class="font-sans text-md">
              Items you add will show up here.
            </p>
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
        >
          <span
            class="absolute h-[1.5px] w-6 bg-current transition-transform duration-300"
            :class="menuOpen ? 'rotate-45' : '-translate-y-1'"
          />
          <span
            class="absolute h-[1.5px] w-6 bg-current transition-transform duration-300"
            :class="menuOpen ? '-rotate-45' : 'translate-y-1'"
          />
        </UButton>

        <template #content>
          <nav aria-label="Main" class="py-4">
            <ul>
              <li v-for="link in links" :key="link.to">
                <UButton
                  :to="link.to"
                  variant="nav"
                  class="-mx-2 px-2 py-3 text-display-xs"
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
