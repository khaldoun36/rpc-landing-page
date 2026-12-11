// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },
  // Nuxt UI also registers @nuxt/fonts, @nuxt/icon and the Tailwind Vite plugin.
  modules: ["@nuxt/ui", "@pinia/nuxt", "@nuxt/content"],
  css: ["~/assets/css/main.css"],
  app: {
    // SVG only (public/favicon.ico was removed). Without this link browsers ask for /favicon.ico and get a 404.
    head: {
      link: [{ rel: "icon", type: "image/svg+xml", href: "/favicon.svg" }],
    },
  },
  runtimeConfig: {
    // Filled from NUXT_PUBLIC_SHOPIFY_STORE_DOMAIN, _STOREFRONT_TOKEN and _API_VERSION (.env in dev and build).
    // Public on purpose: the Storefront API is called from the browser with the public token.
    public: {
      shopify: { storeDomain: "", storefrontToken: "", apiVersion: "" },
    },
  },
  pages: {
    // Pages live in their own folders with page-only components beside them; those must not become routes.
    pattern: ["**/*.vue", "!**/components/**"],
  },
  ui: {
    // No dark theme exists, so skip @nuxtjs/color-mode and its injected script.
    colorMode: false,
    theme: { unstyled: true },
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
