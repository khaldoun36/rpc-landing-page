<script setup lang="ts">
const links = [
  { label: "Home", to: "/" },
  { label: "How It Started", to: "/our-story" },
  { label: "Your Stories", to: "/stories" },
];

// shortcut: no cart exists yet, so this shared state is the placeholder a real cart should write to.
const cartCount = useState("cart-count", () => 0);
</script>

<template>
  <!-- overflow-clip keeps the grid's breakout lines from spilling past the header. -->
  <header
    class="grid-layout sticky top-0 z-50 overflow-clip border-b bg-paper font-heading text-primary"
  >
    <div
      class="flex min-w-0 flex-wrap items-center justify-between gap-x-6 pt-3 lg:flex-nowrap lg:items-stretch lg:gap-x-0 lg:pt-0"
    >
      <NuxtLink to="/" class="shrink-0 lg:flex lg:items-center lg:pr-6">
        <img
          src="/RPC logo-05.svg"
          alt="Roasted Positivity Club"
          class="h-5 w-auto lg:h-6"
        />
      </NuxtLink>

      <nav
        aria-label="Main"
        class="order-last w-full overflow-x-auto border-t lg:order-none lg:w-auto lg:border-t-0 lg:border-l lg:py-2"
      >
        <!-- -ml-2 lines link text up with the logo on mobile; the scroll container clips the overhang. -->
        <ul class="-ml-2 flex w-max lg:ml-0">
          <li v-for="link in links" :key="link.to">
            <NuxtLink
              :to="link.to"
              class="block px-2 py-2 text-md whitespace-nowrap transition-colors hover:bg-primary hover:text-paper focus-visible:bg-primary focus-visible:text-paper lg:px-6 lg:py-3 lg:text-lg"
            >
              {{ link.label }}
            </NuxtLink>
          </li>
        </ul>
      </nav>

      <!-- Negative margin = the link's padding, so the cart text ends on the content edge like the page content. -->
      <div class="-mr-2 lg:-mr-6 lg:ml-auto lg:border-l lg:py-2">
        <NuxtLink
          to="/cart"
          :aria-label="`Cart, ${cartCount} items`"
          class="block px-2 py-2 text-md whitespace-nowrap transition-colors hover:bg-primary hover:text-paper focus-visible:bg-primary focus-visible:text-paper lg:px-6 lg:py-3 lg:text-lg"
        >
          Cart | {{ cartCount }}
        </NuxtLink>
      </div>
    </div>
  </header>
</template>
