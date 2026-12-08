<script setup lang="ts">
const cart = useCartStore();

const drop001: CartProduct = {
  id: "drop-001",
  name: "Drop 001",
  subtitle: "House Blend · 250g",
  price: 9900,
};

function addToCart() {
  cart.addItem(drop001);
  cart.isOpen = true;
}

const roast = { level: 5, steps: 7, label: "Medium-Dark Roast" };
</script>

<template>
  <!-- Spans the breakout track so border-y stops at the container edges (meeting the vertical breakout lines from xl);
       the subgrid inherits the page's named lines so the content still sits in the content column. -->
  <section
    aria-labelledby="drop-001-title"
    class="breakout mb-16 grid grid-cols-subgrid border-y text-primary md:mb-24 lg:mb-32"
  >
    <!-- Editorial split: box photo (2fr) | product card (1fr) from lg; stacked below.
         Padding lives in the columns so the card's border-l meets the section's top and bottom borders. -->
    <div class="col-[content-container] grid lg:grid-cols-[2fr_1fr]">
      <div class="pt-8 lg:pr-8 lg:pb-8">
        <!-- Placeholder: swap the div for <NuxtImg src="…" alt="Drop 001 coffee box" class="size-full object-cover" />. -->
        <div
          role="img"
          aria-label="Drop 001 coffee box"
          class="grid aspect-[4/3] place-items-center border bg-primary/5 lg:aspect-auto lg:h-full"
        >
          <span aria-hidden="true" class="text-sm uppercase">
            Coffee Box Image Placeholder
          </span>
        </div>
      </div>

      <article class="flex flex-col gap-6 py-8 lg:border-l lg:pl-8">
        <!-- Placeholder: swap for <NuxtImg src="…" alt="Drop 001 coffee bag" class="size-full object-contain" />. -->
        <div
          role="img"
          aria-label="Drop 001 coffee bag"
          class="grid aspect-[4/3] place-items-center bg-primary/5 lg:aspect-[4/5]"
        >
          <span aria-hidden="true" class="text-sm uppercase">
            Coffee Bag Image Placeholder
          </span>
        </div>

        <header class="flex items-start justify-between gap-4 border-t pt-6">
          <div>
            <h2 id="drop-001-title" class="text-display-xs font-medium">
              Drop 001
            </h2>
            <p class="text-xs tracking-wider uppercase">House Blend · 250g</p>
          </div>
          <p class="font-heading text-lg whitespace-nowrap tabular-nums">
            {{ formatPrice(drop001.price) }}
          </p>
        </header>

        <dl class="flex flex-col gap-4 border-t pt-6">
          <div>
            <dt class="text-xs tracking-wider uppercase">Tasting notes</dt>
            <dd class="text-md">Creamy, Cacao Nibs, Chocolate Finish</dd>
          </div>
          <div>
            <dt class="text-xs tracking-wider uppercase">Roast</dt>
            <dd>
              <p class="text-md">{{ roast.label }}</p>
              <div
                role="img"
                :aria-label="`Roast level ${roast.level} of ${roast.steps}, from light to dark`"
                class="mt-2 flex gap-1"
              >
                <span
                  v-for="step in roast.steps"
                  :key="step"
                  class="h-2 flex-1"
                  :class="
                    step === roast.level
                      ? 'bg-accent-001'
                      : step < roast.level
                        ? 'bg-primary'
                        : 'bg-primary/15'
                  "
                />
              </div>
              <div
                aria-hidden="true"
                class="mt-1 flex justify-between text-xs uppercase"
              >
                <span>Light</span>
                <span>Dark</span>
              </div>
            </dd>
          </div>
        </dl>

        <UButton variant="cta" class="mt-auto" @click="addToCart"
          >Add to Cart</UButton
        >
      </article>
    </div>
  </section>
</template>
