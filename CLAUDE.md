# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Landing page for Roasted Positivity Club, built on Nuxt 4 (Vue 3) with Tailwind CSS v4 and Nuxt UI in unstyled mode. `app/app.vue` wraps everything in `<UApp>` and renders the sticky `SiteHeader` above the page grid.

`@nuxt/ui` is the only module in `nuxt.config.ts`. It registers the Tailwind Vite plugin, `@nuxt/fonts` and `@nuxt/icon` itself, so don't add those again. `ui.theme.unstyled` strips Nuxt UI's component classes (style components via `class`/`ui` props) and `ui.colorMode` is off. `app/assets/css/main.css` imports `tailwindcss` then `@nuxt/ui`. Nuxt UI's own `body` text colour and antialiasing are undone in our `body` rule, and its `--color-primary` default is overridden by ours. There is no `tailwind.config.js`: v4 theme changes go in that CSS file under `@theme`.

Fonts: `@nuxt/fonts` downloads the two Google fonts declared in `fonts.families` in `nuxt.config.ts` and serves them from the site. Both are variable fonts, requested as weight ranges. In `main.css`, Google Sans Flex is `--font-sans`, which Tailwind uses as the default font for the page. Parkinsans is `--font-heading`, applied to `h1`–`h6` in `@layer base` and available as the `font-heading` utility.

Brand colors are `--color-*` tokens in that same `@theme`: `primary` is the core brown, and accents are numbered (`accent-001` is orange). Add new accents as `--color-accent-002` and so on. Headings get `primary` from `@layer base`; there is no base `body` color or background. `--color-paper` (off-white) is defined but not applied anywhere yet.

Borders and outlines default to `--color-primary` (a base-layer rule on `*`), and `--default-border-width` and `--default-outline-width` are 0.75px, so plain `border`, `border-t` etc., `divide-x/y` and `outline` use it. Don't hard-code `border-[1px]`.

Header: `app/components/SiteHeader.vue` is a sticky `.grid-layout` rendered in `app.vue` before the page grid, so its logo, nav and cart line up with the page's content column. Below `lg` the nav drops to a second row. The cart count is a `useState("cart-count")` placeholder; a real cart should write to it.

Type scale: Tailwind's default font sizes are replaced (`--text-*: initial`) by the Untitled UI scale: `text-xs`/`sm`/`md`/`lg`/`xl` for body text and `text-display-xs` through `text-display-2xl` for headings. `text-base` and `text-2xl`–`text-9xl` don't exist; use `text-md` and the `text-display-*` sizes.

Page layout: `.grid-layout` in `main.css` is a breakout grid. Its children sit in the centered content column by default; add `.breakout` for a slightly wider column or `.full-width` to span edge to edge. Use it for page sections instead of `max-w-*` containers. From 1280px up, a `::before` on `.grid-layout` draws vertical lines (default border color) on the breakout edges, drawn above the content and ignoring clicks.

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
- `app/app.vue` is the root. Adding `app/pages/` turns on file-based routing, and then `app.vue` must render `<NuxtPage />`.

## Skills

`.claude/skills/ponytail` (tracked in `skills-lock.json`) is installed for this project: prefer the smallest change that fully solves the task.
