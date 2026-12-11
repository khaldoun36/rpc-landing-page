<script setup lang="ts">
// Hover / press / focus-within highlight per story, cycling the accent tokens in order (001 → 002 → 003 → 001 …).
// Whole static strings, never built from parts, so Tailwind generates every class. Text colour per accent for contrast:
// Espresso on Tangerine 4.4:1 and Butter 9.3:1; Vanilla on Terracotta 4.9:1 (h3 gets its colour from the base layer, so it's set too).
const accentClasses = [
  "hover:bg-accent-001 active:bg-accent-001 focus-within:bg-accent-001",
  "hover:bg-accent-002 active:bg-accent-002 focus-within:bg-accent-002",
  "hover:bg-accent-003 active:bg-accent-003 focus-within:bg-accent-003 hover:text-paper active:text-paper focus-within:text-paper hover:[&_h3]:text-paper active:[&_h3]:text-paper focus-within:[&_h3]:text-paper",
];

// Stories live in content/stories/*.md (Nuxt Content), newest first.
const { data: stories } = await useAsyncData("stories", () =>
  queryCollection("stories").order("date", "DESC").all(),
);
// Desktop (lg+) shows only the 5 newest; smaller screens get them all. The extra slides are removed, not hidden:
// Embla measures display:none slides at 0 and then thinks the track fits, disabling the arrows. isDesktop is set
// after mount, so server and first client render match; only the off-screen 6th+ slides drop out afterwards.
const DESKTOP_LIMIT = 5;
const isDesktop = ref(false);
onMounted(() => {
  const query = matchMedia("(width >= 64rem)");
  const sync = () => (isDesktop.value = query.matches);
  sync();
  query.addEventListener("change", sync);
  onBeforeUnmount(() => query.removeEventListener("change", sync));
});
const items = computed(() =>
  (stories.value ?? [])
    .map((story, i) => ({
      ...story,
      class: accentClasses[i % accentClasses.length],
    }))
    .slice(0, isDesktop.value ? DESKTOP_LIMIT : undefined),
);

/** "2026-12-01" → "01.12.2026" (day first, as in the UAE). */
const displayDate = (iso: string) => iso.split("-").reverse().join(".");

// The arrows live in the section header, so drive Embla through the API UCarousel exposes.
const carousel = useTemplateRef("carousel");
const canPrev = ref(false);
const canNext = ref(false);
watch(
  () => carousel.value?.emblaApi,
  (api) => {
    if (!api) return;
    const sync = () => {
      canPrev.value = api.canScrollPrev();
      canNext.value = api.canScrollNext();
    };
    sync();
    api.on("select", sync).on("reInit", sync);
  },
);
</script>

<template>
  <!-- Last section: no bottom margin or border; the footer's colour change closes it.
       Same breakout + subgrid pattern as the sections above; the carousel spans the whole breakout track
       so slides run to the vertical grid lines and the next one peeks in. -->
  <section
    id="your-stories"
    aria-labelledby="your-stories-title"
    class="breakout grid scroll-mt-16 grid-cols-subgrid text-primary lg:scroll-mt-17"
  >
    <header
      class="col-[content-container] flex items-end justify-between gap-x-6 gap-y-16 pb-8 max-md:flex-wrap lg:pb-12"
    >
      <h2
        id="your-stories-title"
        class="isolate max-w-4xl text-display-xs font-medium max-[359px]:text-xl md:text-display-sm"
      >
        <MarkerHighlight>Tales from the Clubhouse</MarkerHighlight> brings
        together little moments shared over good coffee, collected from our
        members, friends, and the occasional neighbour.
      </h2>
      <!-- Below md the row wraps (the highlighted phrase can't), so the arrows drop to their own line, right-aligned;
           gap-y-16 leaves room for the mascot standing on them. -->
      <div class="relative ml-auto flex shrink-0">
        <!-- Decorative: stands on the arrows, centred over the join, feet 4px clear of the buttons (and click-through).
             Heights match the hero mascot (≈58/81/115px). -->
        <img
          src="/rpc-sun-mascot-standing-wave.svg"
          alt=""
          aria-hidden="true"
          width="850"
          height="1126"
          class="pointer-events-none absolute bottom-full left-1/2 mb-1 h-14 w-auto -translate-x-1/2 select-none md:h-20 lg:h-28"
        />
        <UButton
          variant="nav"
          aria-label="Previous stories"
          :disabled="!canPrev"
          class="grid size-10 place-items-center border transition-invert active:scale-[0.97] disabled:pointer-events-none disabled:opacity-30"
          @click="carousel?.emblaApi?.scrollPrev()"
        >
          <svg viewBox="0 0 24 24" class="size-5" aria-hidden="true">
            <path
              d="M15 5l-7 7 7 7"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
            />
          </svg>
        </UButton>
        <UButton
          variant="nav"
          aria-label="Next stories"
          :disabled="!canNext"
          class="-ml-px grid size-10 place-items-center border transition-invert active:scale-[0.97] disabled:pointer-events-none disabled:opacity-30"
          @click="carousel?.emblaApi?.scrollNext()"
        >
          <svg viewBox="0 0 24 24" class="size-5" aria-hidden="true">
            <path
              d="M9 5l7 7-7 7"
              fill="none"
              stroke="currentColor"
              stroke-width="1.5"
            />
          </svg>
        </UButton>
      </div>
    </header>

    <!-- Unstyled mode: viewport, track and slide widths must be set here. Arrow keys work when the carousel has focus. -->
    <UCarousel
      ref="carousel"
      v-slot="{ item }"
      :items="items"
      align="start"
      class="col-[breakout] border-t"
      :ui="{
        viewport: 'overflow-hidden',
        container: 'flex',
        item: 'min-w-0 shrink-0 grow-0 basis-[85%] border-r transition-invert focus-within:transition-none md:basis-[45%] lg:basis-[35%] xl:basis-[28%] [&_h3]:transition-invert',
      }"
    >
      <!-- relative: the "Read more" link's overlay span stretches over the whole card, so anywhere is clickable.
           Nothing between here and the link may be positioned. Padding lives here so the card fills its slide. -->
      <article
        class="relative flex h-full flex-col gap-3 px-4 py-8 md:px-6 xl:px-8"
      >
        <!-- Polaroid print proportions (88 × 107 mm). -->
        <img
          v-if="item.image"
          :src="item.image"
          :alt="`${item.title} photo`"
          class="mb-3 aspect-88/107 w-full border object-cover"
        />
        <div
          v-else
          role="img"
          :aria-label="`${item.title} photo`"
          class="mb-3 grid aspect-88/107 place-items-center border bg-primary/5"
        >
          <span aria-hidden="true" class="text-sm uppercase">
            Story Photo Placeholder
          </span>
        </div>
        <p class="font-sans text-xs tracking-wider uppercase tabular-nums">
          {{ item.tag }} |
          <time :datetime="item.date">{{ displayDate(item.date) }}</time>
        </p>
        <h3 class="font-heading text-lg font-medium md:text-xl">
          {{ item.title }}
        </h3>
        <p class="line-clamp-3 font-sans text-md">{{ item.description }}</p>
        <UButton
          :to="item.path"
          class="mt-auto self-start bg-primary px-2 py-1 font-sans text-xs tracking-wider text-paper uppercase"
        >
          Read more<span class="sr-only">: {{ item.title }}</span>
          <span class="absolute inset-0" aria-hidden="true" />
        </UButton>
      </article>
    </UCarousel>
  </section>
</template>
