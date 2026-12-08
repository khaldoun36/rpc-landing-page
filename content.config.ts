import { defineCollection, defineContentConfig, z } from "@nuxt/content";

export default defineContentConfig({
  collections: {
    // Community stories. `title` and `description` (the card excerpt) come with the page type.
    stories: defineCollection({
      type: "page",
      source: "stories/**/*.md",
      schema: z.object({
        tag: z.string(),
        author: z.string(),
        // ISO day (YYYY-MM-DD): sorts correctly as text, shown day-first on the cards.
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        image: z.string().optional(),
      }),
    }),
  },
});
