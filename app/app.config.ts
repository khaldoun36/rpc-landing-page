export default defineAppConfig({
  ui: {
    button: {
      variants: {
        variant: {
          // Header nav links, cart and drawer controls: invert to primary/paper on hover and keyboard focus.
          nav: "block transition-invert hover:bg-primary hover:text-paper focus-visible:bg-primary focus-visible:text-paper focus-visible:transition-none",
          // Primary call to action: solid primary, inverts to paper (same pairing as nav) on hover and keyboard focus;
          // scales to 0.97 while pressed. Keyboard focus switches instantly (no fade on Tab).
          cta: "block border bg-primary px-6 py-3 text-center font-heading text-lg text-paper transition-invert hover:bg-paper hover:text-primary focus-visible:bg-paper focus-visible:text-primary focus-visible:transition-none active:scale-[0.97]",
        },
      },
    },
  },
});
