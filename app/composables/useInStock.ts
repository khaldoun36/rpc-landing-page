/** Whether the product can be ordered right now, asked from the Worker in the browser: the pages are prerendered,
 *  and stock changes with every order. `undefined` until the answer is in.
 *  No answer at all (the dev server has no Worker; the network failed) counts as yes, because the Worker checks
 *  stock again when the order is placed. */
export function useInStock() {
  const { data, status } = useLazyFetch<{ available: boolean }>("/api/stock", {
    server: false,
  });
  return computed(() => {
    if (status.value === "success") return data.value?.available !== false;
    return status.value === "error" ? true : undefined;
  });
}
