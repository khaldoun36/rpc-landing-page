<script setup lang="ts">
const route = useRoute();

const { data: story } = await useAsyncData(route.path, () =>
  queryCollection("stories").path(route.path).first(),
);
if (!story.value) {
  throw createError({
    statusCode: 404,
    statusMessage: "Story not found",
    fatal: true,
  });
}

useSeoMeta({ title: story.value.title, description: story.value.description });

/** "2026-12-01" → "01.12.2026" (day first, as in the UAE). */
const displayDate = (iso: string) => iso.split("-").reverse().join(".");
</script>

<template>
  <!-- shortcut: placeholder story layout; flesh out once real stories and photos exist. -->
  <main v-if="story" class="grid-layout text-primary">
    <article class="flex max-w-3xl flex-col gap-6 py-16 md:py-24">
      <UButton
        to="/#your-stories"
        variant="nav"
        class="-ml-2 self-start px-2 py-1 text-xs tracking-wider uppercase"
      >
        ← All stories
      </UButton>

      <p class="text-xs tracking-wider uppercase tabular-nums">
        {{ story.tag }} |
        <time :datetime="story.date">{{ displayDate(story.date) }}</time> |
        {{ story.author }}
      </p>
      <h1 class="text-display-xs font-medium md:text-display-md">
        {{ story.title }}
      </h1>
      <p class="text-lg">{{ story.description }}</p>

      <ContentRenderer :value="story" class="flex flex-col gap-4 text-md" />
    </article>
  </main>
</template>
