<!-- Hand-drawn marker stroke behind inline text. Keep punctuation outside the slot.
     nowrap keeps the phrase on one line so the single SVG covers it; the SVG is absolute, so line height and spacing are untouched.
     The -z-10 stroke joins the nearest stacking context: put `isolate` on the heading so it paints behind all of the
     heading's text (punctuation next to the mark included) but above the page background. -->
<template>
  <mark class="relative bg-transparent whitespace-nowrap text-inherit">
    <slot />
    <svg
      aria-hidden="true"
      viewBox="0 0 200 40"
      preserveAspectRatio="none"
      class="absolute top-[18%] -left-[0.15em] -z-10 h-[72%] w-[calc(100%+0.3em)] fill-accent-001"
    >
      <path
        d="M4 10C28 6 62 8 98 6S168 3 196 7C193 13 198 19 195 25C197 29 194 32 197 35C158 37 122 34 86 36S24 38 5 34C2 28 6 22 2 16C4 14 2 12 4 10Z"
      />
    </svg>
  </mark>
</template>
