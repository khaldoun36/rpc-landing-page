import { defineCollection, defineContentConfig, z } from "@nuxt/content";

export default defineContentConfig({
  collections: {
    // Community stories. `title` and `description` (the card excerpt) come with the page type.
    stories: defineCollection({
      type: "page",
      // The community-story-NN.md files are templates: kept in the repo, left out of the site. With no real story,
      // the homepage section and /stories show StoriesComingSoon instead of cards; add a story file under any
      // other name and the cards come back by themselves.
      source: {
        include: "stories/**/*.md",
        exclude: ["stories/community-story-*.md"],
      },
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
