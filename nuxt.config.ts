import tailwindcss from "@tailwindcss/vite";

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: "2025-07-15",
  devtools: { enabled: true },
  modules: ["@nuxt/fonts"],
  css: ["~/assets/css/main.css"],
  fonts: {
    families: [
      // Weight ranges request the variable font files.
      { name: "Parkinsans", provider: "google", weights: ["300 800"] },
      { name: "Google Sans Flex", provider: "google", weights: ["1 1000"] },
    ],
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
