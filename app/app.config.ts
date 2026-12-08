export default defineAppConfig({
  ui: {
    button: {
      variants: {
        variant: {
          // Header nav links, cart and drawer controls: invert to primary/paper on hover and keyboard focus.
          nav: "block transition-colors hover:bg-primary hover:text-paper focus-visible:bg-primary focus-visible:text-paper",
          // Primary call to action: solid primary, inverts to paper (same pairing as nav) on hover and keyboard focus.
          cta: "block border bg-primary px-6 py-3 text-center font-heading text-lg text-paper transition-colors hover:bg-paper hover:text-primary focus-visible:bg-paper focus-visible:text-primary",
        },
      },
    },
  },
});
