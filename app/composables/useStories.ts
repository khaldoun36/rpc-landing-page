/** All stories (content/stories/*.md), newest first. One shared key, so the homepage and /stories reuse the fetched list. */
export function useStories() {
  return useAsyncData("stories", () =>
    queryCollection("stories").order("date", "DESC").all(),
  );
}
