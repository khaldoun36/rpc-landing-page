<script setup lang="ts">
import FeaturedDrop from "./components/FeaturedDrop.vue";
import OurStory from "./components/OurStory.vue";
</script>

<template>
  <main class="grid-layout">
    <section
      aria-labelledby="hero-title"
      class="max-w-5xl py-16 md:py-24 lg:py-32"
    >
      <h1
        id="hero-title"
        class="isolate text-display-xs font-medium md:text-display-md"
      >
        One less thing to worry about. One more reason to
        <MarkerHighlight>smile</MarkerHighlight>. Great coffee, roasted by
        people who love it and sent straight to your door. No jargon,
        <MarkerHighlight>no homework</MarkerHighlight>.
      </h1>
    </section>

    <FeaturedDrop />
    <OurStory />
  </main>
</template>
