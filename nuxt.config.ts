// The one switch for how the shop sells. Unset, or anything but "false": product, cart and checkout come from Shopify.
// USE_SHOPIFY=false in .env or the build environment: the direct-sales fallback (product from
// shared/utils/product.ts, the /checkout page, payment on Ziina). It is read at build time, so rebuild and redeploy.
const USE_SHOPIFY = process.env.USE_SHOPIFY !== "false";

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },
  // Nuxt UI also registers @nuxt/fonts, @nuxt/icon and the Tailwind Vite plugin.
  modules: ["@nuxt/ui", "@pinia/nuxt", "@nuxt/content"],
  css: ["~/assets/css/main.css"],
  app: {
    head: {
      // For pages without their own: the 404 page, and with Shopify on the home page, whose title and description
      // are the product's and only arrive in the browser. Link previews don't run JavaScript, so they show these.
      title: "Roasted Positivity Club",
      meta: [
        {
          name: "description",
          content:
            "Great coffee, roasted by people who love it and sent straight to your door. No jargon, no homework.",
        },
      ],
      // SVG only (public/favicon.ico was removed). Without this link browsers ask for /favicon.ico and get a 404.
      link: [{ rel: "icon", type: "image/svg+xml", href: "/favicon.svg" }],
    },
  },
  runtimeConfig: {
    // Filled from NUXT_PUBLIC_SHOPIFY_STORE_DOMAIN, _STOREFRONT_TOKEN and _API_VERSION (.env locally, build
    // variables on CI) and written into the pages at build time.
    // Public on purpose: the Storefront API is called from the browser with the public token.
    public: {
      shopify: { storeDomain: "", storefrontToken: "", apiVersion: "" },
    },
  },
  // The switch reaches the app as a constant the bundler can see, so a build carries only the code of the path
  // that is on: a Shopify build has no trace of the local product or its payment link.
  vite: {
    define: { "import.meta.env.USE_SHOPIFY": JSON.stringify(USE_SHOPIFY) },
  },
  // Static site: every page is prerendered and served as files (Cloudflare Workers static assets, see wrangler.jsonc).
  // Pinned so a build on Cloudflare's CI, where Nitro would pick its Workers preset, gives the same output.
  nitro: { preset: "static" },
  // worker.ts is outside Nuxt (Wrangler bundles it), so the type check has to be told about it.
  typescript: { nodeTsConfig: { include: ["../worker.ts"] } },
  hooks: {
    // With Shopify on, a build without its values would still succeed and ship a shop that can't load its product.
    // This hook skips `nuxt prepare` (which runs on install); dev is let through.
    "nitro:build:before"(nitro) {
      if (nitro.options.dev || !USE_SHOPIFY) return;
      const missing = ["STORE_DOMAIN", "STOREFRONT_TOKEN", "API_VERSION"]
        .map((key) => `NUXT_PUBLIC_SHOPIFY_${key}`)
        .filter((name) => !process.env[name]);
      if (missing.length)
        throw new Error(
          `Missing ${missing.join(", ")}: set them in .env or the build environment.`,
        );
    },
  },
  pages: {
    // Pages live in their own folders with page-only components beside them; those must not become routes.
    // With Shopify on, checkout is Shopify's, so our /checkout page doesn't exist.
    pattern: [
      "**/*.vue",
      "!**/components/**",
      ...(USE_SHOPIFY ? ["!checkout/**"] : []),
    ],
  },
  ui: {
    // No dark theme exists, so skip @nuxtjs/color-mode and its injected script.
    colorMode: false,
    theme: { unstyled: true },
  },
  icon: {
    // Bundle the icons used in app/ (the footer's fa7-brands ones, 1.5 KB). A static site has no icon endpoint,
    // so pages rendered in the browser (the 404 page) would otherwise fetch them from Iconify's CDN.
    clientBundle: { scan: true },
  },
  content: {
    // Node 22.5+ ships node:sqlite, so no native better-sqlite3 build is needed.
    experimental: { sqliteConnector: "native" },
  },
  fonts: {
    families: [
      // Weight ranges request the variable font files.
      { name: "Parkinsans", provider: "google", weights: ["300 800"] },
      { name: "Google Sans Flex", provider: "google", weights: ["1 1000"] },
    ],
  },
});
