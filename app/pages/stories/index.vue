<script setup lang="ts">
// Every story, newest first: the same list (and cache key) as the homepage carousel, which shows 5 on desktop.
const { data: stories } = await useStories();

useSeoMeta({
  title: "Your Stories",
  description:
    "Little moments shared over good coffee, collected from our members, friends, and the occasional neighbour.",
});
</script>

<template>
  <main class="grid-layout text-primary">
    <!-- Same copy as the homepage section heading; page-title size as the other h1s.
         The highlight can't wrap, so the smallest phones drop a size (as on the homepage). -->
    <h1
      class="isolate max-w-5xl pt-16 pb-8 text-display-xs font-medium max-[359px]:text-xl md:pt-24 md:text-display-md lg:pb-12"
    >
      <MarkerHighlight>Tales from the Clubhouse</MarkerHighlight> brings
      together little moments shared over good coffee, collected from our
      members, friends, and the occasional neighbour.
    </h1>

    <!-- Breakout width like the homepage carousel, so from xl the outer edges meet the vertical grid lines.
         Each cell's border-t draws the row lines; border-r separates columns except the last in each row
         (from xl the breakout line draws that edge). No bottom border: the footer closes the page. -->
    <StoriesComingSoon v-if="!stories?.length" class="breakout border-t" />
    <ul v-else class="breakout grid md:grid-cols-2 lg:grid-cols-3">
      <li
        v-for="(story, i) in stories"
        :key="story.path"
        class="border-t md:border-r md:max-lg:nth-[2n]:border-r-0 lg:nth-[3n]:border-r-0"
      >
        <StoryCard :story="story" :accent="i" heading="h2" />
      </li>
    </ul>
  </main>
</template>
