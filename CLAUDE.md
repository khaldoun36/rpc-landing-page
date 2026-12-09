# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Landing page for Roasted Positivity Club, built on Nuxt 4 (Vue 3) with Tailwind CSS v4 and Nuxt UI in unstyled mode. `app/app.vue` wraps everything in `<UApp>` and renders the sticky `SiteHeader` above `<NuxtPage />`. Each page in `app/pages/` owns its `<main class="grid-layout">`. Pages: the homepage (`app/pages/(home)/`) and a story page (`app/pages/stories/[slug]/`). The nav links jump to homepage sections: `#our-story` and `#your-stories`. `YourStories` uses `UCarousel` in unstyled mode: its `ui` prop has to set the viewport/track/slide classes, and the header arrows drive it through the exposed `emblaApi`.

Content: `@nuxt/content` v3 with the `native` SQLite connector (`node:sqlite`, so Node 22.5+; no `better-sqlite3` build). `content.config.ts` defines the `stories` page collection from `content/stories/*.md`. Frontmatter: `title`, `description` (the card excerpt), `tag`, `author`, `date` (quoted `"YYYY-MM-DD"`; unquoted YAML dates become Date objects and fail the schema), and an optional `image`. Use `z` from `@nuxt/content`, not a separate `zod` install (Content is on zod 3). The seeded stories are placeholders. Each story card is an `<article class="relative">` made fully clickable by an `absolute inset-0` span inside its "Read more" `UButton`. Keep every element between the article and that link unpositioned, or the overlay shrinks.

Modules in `nuxt.config.ts`: `@nuxt/ui`, `@pinia/nuxt` and `@nuxt/content`. Nuxt UI registers the Tailwind Vite plugin, `@nuxt/fonts` and `@nuxt/icon` itself, so don't add those again. `ui.theme.unstyled` strips Nuxt UI's component classes (style components via `class`/`ui` props) and `ui.colorMode` is off. `app/assets/css/main.css` imports `tailwindcss` then `@nuxt/ui`. Nuxt UI's own `body` text colour and antialiasing are undone in our `body` rule, and its `--color-primary` default is overridden by ours. There is no `tailwind.config.js`: v4 theme changes go in that CSS file under `@theme`.

Fonts: `@nuxt/fonts` downloads the two Google fonts declared in `fonts.families` in `nuxt.config.ts` and serves them from the site. Both are variable fonts, requested as weight ranges. In `main.css`, Google Sans Flex is `--font-sans`, which Tailwind uses as the default font for the page. Parkinsans is `--font-heading`, applied to `h1`–`h6` in `@layer base` and available as the `font-heading` utility.

Brand colors are `--color-*` tokens in that same `@theme`: `primary` is Espresso #3E2213 (brand, text, borders), `paper` is Vanilla #FFF8EC (page and header background), and accents are numbered: `accent-001` Tangerine #EB6424 (primary accent), `accent-002` Butter Yellow #F4C95D (secondary accent) and `accent-003` Terracotta #B84A27 (midtone). Add new accents as `--color-accent-004` and so on. Use only these tokens; no hard-coded colors in components. Contrast on Vanilla: Espresso 13.8:1, Terracotta 4.9:1 (fine for body text), Tangerine 3.1:1 (large text or decoration only), Butter Yellow 1.5:1 (backgrounds and decoration only; Espresso on Butter is 9.3:1). Headings get `primary` from `@layer base`; `body` sets the `paper` background but no text color.

Borders and outlines default to `--color-primary` (a base-layer rule on `*`), and `--default-border-width` and `--default-outline-width` are 0.75px, so plain `border`, `border-t` etc., `divide-x/y` and `outline` use it. Don't hard-code `border-[1px]`.

Header: `app/components/SiteHeader.vue` is a sticky `.grid-layout` rendered in `app.vue` before the page grid, so its logo, nav and cart line up with the page's content column. Below `lg` the nav moves into a non-modal top `UDrawer` toggled by a two-line hamburger, and the cart stays in the header. The drawer is portalled into `#__nuxt`, because Nuxt UI makes that element `isolate` and the default body portal would cover the header. While it is open, Reka's `useBodyScrollLock` (from `reka-ui`, a direct dependency pinned to Nuxt UI's version) locks scrolling. It also sets `body { pointer-events: none }`, so the header and drawer carry `pointer-events-auto`. The cart button opens a modal right-side `UDrawer`, full width on mobile and `sm:max-w-md` above that, with an empty-state placeholder. Only one of the menu and cart drawers is open at a time. Its overlay needs `pointer-events-auto` because the header has it. Cart state is the Pinia store `useCartStore()` in `app/stores/cart.ts` (auto-imported by `@pinia/nuxt`). It holds `items`, `isOpen`, the getters `itemCount`/`subtotal`/`isEmpty`, and the actions `addItem`/`updateQuantity`/`removeItem`/`clearCart`. It also exposes free-shipping getters (`amountToFreeShipping`, `hasFreeShipping`, `freeShippingProgress`) for the AED 150 threshold, plus `shippingFee` (a flat AED 15 below the threshold, 0 when free or empty) and `total` (subtotal plus shipping). Prices, including the threshold, are integer fils (1/100 AED); display them with `formatPrice()` from `app/utils/`, which drops `.00` from whole amounts ("AED 99", "AED 75.50"). Use `storeToRefs` when destructuring. `items` (not `isOpen`) persist in `localStorage` under `rpc:cart` via `app/plugins/cart-storage.client.ts`. The plugin restores them on `app:mounted` (after hydration, so the server's empty cart and the first client render match), saves on every change, drops invalid or corrupted entries, and syncs other tabs through the `storage` event. Never read `localStorage` inside the store itself.

Footer: `app/components/SiteFooter.vue`, rendered in `app.vue` after `<NuxtPage />`, as a Vanilla (`paper`) card in the content column, framed by a Tangerine (`accent-001`) band. The card has three columns from `lg` (logo and socials | nav | Spotify embed) plus a centered copyright row, with no borders and sharp corners throughout. Nav items come from `navLinks` in `app/utils/navLinks.ts`, shared with the header, so edit them there. Icons are `UIcon` with the locally installed `@iconify-json/fa7-brands` set (`i-fa7-brands-*`). The Spotify playlist is the `SPOTIFY_PLAYLIST_ID` constant at the top of the footer; it and the social URLs are placeholders. Spotify rounds its player inside the iframe, so the iframe is 24px taller than its 352px `overflow-hidden` frame and shifted up 12px to crop the curves. use `UButton` for every link (`to`) and button, not `<button>`, `<a>` or `NuxtLink`. Custom variants are defined in `app/app.config.ts`: `variant="nav"` (transparent, inverts to primary/paper on hover and focus) and `variant="cta"` (solid primary, inverts to paper). Don't define `solid`: it's Nuxt UI's default variant, so it would style every button. Sizing and spacing go in `class`. Icon-only or image-only buttons need an `aria-label`. A template ref on a `UButton` is a component instance, so use `.$el` to focus it.

Highlights: `<MarkerHighlight>` (`app/components/MarkerHighlight.vue`) draws an accent brush stroke behind a short phrase. Keep punctuation outside it, and give the parent heading `isolate` so the stroke paints behind the heading's text. It doesn't wrap, so use it only for a few words.

Type scale: Tailwind's default font sizes are replaced (`--text-*: initial`) by the Untitled UI scale: `text-xs`/`sm`/`md`/`lg`/`xl` for body text and `text-display-xs` through `text-display-2xl` for headings. `text-base` and `text-2xl`–`text-9xl` don't exist; use `text-md` and the `text-display-*` sizes.

Page layout: `.grid-layout` in `main.css` is a breakout grid. Its children sit in the centered content column by default; add `.breakout` for a slightly wider column or `.full-width` to span edge to edge. Use it for page sections instead of `max-w-*` containers. For a bordered section (like `FeaturedDrop`), use `breakout grid grid-cols-subgrid border-y`, so the borders stop at the vertical breakout lines, and put the content in a `col-[content-container]` child; the subgrid inherits the page's named lines. From 1280px up, a `::before` on `.grid-layout` draws vertical lines (default border color) on the breakout edges, drawn above the content and ignoring clicks.

## Commands

Use pnpm (pinned via `packageManager` in `package.json`).

- `pnpm install`: install deps; `postinstall` runs `nuxt prepare` to generate `.nuxt/`
- `pnpm dev`: dev server at http://localhost:3000
- `pnpm build`: production build to `.output/`
- `pnpm generate`: static prerender (likely the right choice for a landing page)
- `pnpm preview`: serve the production build locally
- `pnpm format`: Prettier over the whole repo; `prettier-plugin-tailwindcss` sorts class names, reading the theme from `app/assets/css/main.css`

There is no lint, typecheck or test setup yet. Typecheck without installing anything: `pnpm dlx --package vue-tsc --package typescript@5 vue-tsc -b --noEmit`. TypeScript 7 doesn't work with vue-tsc yet.

## Architecture notes

- Nuxt 4 layout: app source lives under `app/` (srcDir), so `components/`, `pages/`, `layouts/`, `composables/` and `assets/` belong in `app/`, not the repo root. Static files that are served as-is go in `public/`.
- Components, composables and Vue APIs are auto-imported; don't add manual imports for them.
- `tsconfig.json` only references the generated `.nuxt/tsconfig.*.json` files. If types are missing, run `pnpm nuxt prepare` (or `pnpm install`) to regenerate `.nuxt/`.
- `app/app.vue` is the root; file-based routing is on (`app/pages/`), so keep page content out of `app.vue`.
- Every page has its own folder: `app/pages/<route>/index.vue` plus `app/pages/<route>/components/` for components only that page uses. The homepage is the route group `app/pages/(home)/`, which keeps the URL `/`. `pages.pattern` in `nuxt.config.ts` stops `components/` folders from becoming routes. Don't use `ignore`/`.nuxtignore` for this, because it breaks HMR. Colocated components are not auto-imported, so import them explicitly in the page. Components used by more than one page (`SiteHeader`, `MarkerHighlight`) stay in `app/components/`.

## Skills

`.claude/skills/ponytail` (tracked in `skills-lock.json`) is installed for this project: prefer the smallest change that fully solves the task.
