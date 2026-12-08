<script setup lang="ts">
import FeaturedDrop from "./components/FeaturedDrop.vue";
import OurStory from "./components/OurStory.vue";
import YourStories from "./components/YourStories.vue";
</script>

<template>
  <main class="grid-layout">
    <!-- relative: anchors the mascot to the hero's bottom-right. The 5xl cap lives on the h1 so the section spans the content column. -->
    <section
      aria-labelledby="hero-title"
      class="relative py-16 md:py-24 lg:py-32"
    >
      <h1
        id="hero-title"
        class="isolate max-w-5xl text-display-xs font-medium md:text-display-md"
      >
        One less thing to worry about. One more reason to
        <MarkerHighlight>smile</MarkerHighlight>. Great coffee, roasted by
        people who love it and sent straight to your door. No jargon,
        <MarkerHighlight>no homework</MarkerHighlight>.
      </h1>

      <!-- Decorative. 80/112/160px wide ≈ 58/81/115px tall stays inside the bottom padding (64/96/128px) with room to spare,
           so it sits on the section edge and never reaches the headline. -->
      <img
        src="/rpc-sun-mascot-lounging-wave.svg"
        alt=""
        aria-hidden="true"
        width="1226"
        height="885"
        class="pointer-events-none absolute right-0 bottom-0 w-20 select-none md:w-28 lg:w-40"
      />
    </section>

    <FeaturedDrop />
    <OurStory />
    <YourStories />
  </main>
</template>
