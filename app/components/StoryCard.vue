<script setup lang="ts">
import type { StoriesCollectionItem } from "@nuxt/content";

const {
  story,
  accent = 0,
  heading = "h3",
} = defineProps<{
  story: StoriesCollectionItem;
  /** Position in the list; picks the hover accent, cycling 001 → 002 → 003 → 004 → 005 → 001 … */
  accent?: number;
  /** Title element, so the card fits the page's heading outline (h2 under the /stories h1, h3 under a section h2). */
  heading?: "h2" | "h3";
}>();

// Hover / press / focus-within highlight. Whole static strings, never built from parts, so Tailwind generates every class.
// Text colour per accent for contrast: Espresso on Tangerine 4.4:1 and Butter 9.3:1; Vanilla on Terracotta 4.9:1,
// on Olive (004) 4.15:1 (the best of the tokens, under 4.5:1 for small text) and on Teal (005) 4.6:1.
const accentClasses = [
  "hover:bg-accent-001 active:bg-accent-001 focus-within:bg-accent-001",
  "hover:bg-accent-002 active:bg-accent-002 focus-within:bg-accent-002",
  "hover:bg-accent-003 active:bg-accent-003 focus-within:bg-accent-003 hover:text-paper active:text-paper focus-within:text-paper",
  "hover:bg-accent-004 active:bg-accent-004 focus-within:bg-accent-004 hover:text-paper active:text-paper focus-within:text-paper",
  "hover:bg-accent-005 active:bg-accent-005 focus-within:bg-accent-005 hover:text-paper active:text-paper focus-within:text-paper",
];
</script>

<template>
  <!-- relative: the "Read more" link's overlay span stretches over the whole card, so anywhere is clickable.
       Nothing between here and the link may be positioned. h-full so the highlight fills the slide or grid cell. -->
  <article
    class="relative flex h-full flex-col gap-3 px-4 py-8 transition-invert focus-within:transition-none md:px-6 xl:px-8"
    :class="accentClasses[accent % accentClasses.length]"
  >
    <!-- Polaroid print proportions (88 × 107 mm). -->
    <img
      v-if="story.image"
      :src="story.image"
      :alt="`${story.title} photo`"
      class="mb-3 aspect-88/107 w-full border object-cover"
    />
    <div
      v-else
      role="img"
      :aria-label="`${story.title} photo`"
      class="mb-3 grid aspect-88/107 place-items-center border bg-primary/5"
    >
      <span aria-hidden="true" class="text-sm uppercase">
        Story Photo Placeholder
      </span>
    </div>
    <p class="font-sans text-xs tracking-wider uppercase tabular-nums">
      {{ story.tag }} |
      <time :datetime="story.date">{{ displayDate(story.date) }}</time>
    </p>
    <!-- text-inherit: follows the card's colour (Vanilla on Terracotta) instead of the base layer's heading colour. -->
    <component
      :is="heading"
      class="font-heading text-lg font-medium text-inherit md:text-xl"
    >
      {{ story.title }}
    </component>
    <p class="line-clamp-3 font-sans text-md">{{ story.description }}</p>
    <UButton
      :to="story.path"
      class="mt-auto self-start bg-primary px-2 py-1 font-sans text-xs tracking-wider text-paper uppercase"
    >
      Read more<span class="sr-only">: {{ story.title }}</span>
      <span class="absolute inset-0" aria-hidden="true" />
    </UButton>
  </article>
</template>
