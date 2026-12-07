# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Landing page for Roasted Positivity Club, built on Nuxt 4 (Vue 3). The repo is currently the unmodified Nuxt minimal starter: `app/app.vue` only renders `<NuxtWelcome />`, and the only setup so far is Tailwind CSS v4 and `@nuxt/fonts`.

Tailwind v4 is wired in through the `@tailwindcss/vite` plugin in `nuxt.config.ts`, not `@nuxtjs/tailwindcss`. Its entry file is `app/assets/css/main.css` (`@import "tailwindcss";`). There is no `tailwind.config.js`: v4 theme changes go in that CSS file under `@theme`.

Fonts: `@nuxt/fonts` downloads the two Google fonts declared in `fonts.families` in `nuxt.config.ts` and serves them from the site. Both are variable fonts, requested as weight ranges. In `main.css`, Google Sans Flex is `--font-sans`, which Tailwind uses as the default font for the page. Parkinsans is `--font-heading`, applied to `h1`–`h6` in `@layer base` and available as the `font-heading` utility.

Brand colors are `--color-*` tokens in that same `@theme`: `primary` is the core brown, and accents are numbered (`accent-001` is orange). Add new accents as `--color-accent-002` and so on. Base text color is set in `@layer base`: headings use `primary`, and everything else inherits `primary` at 85% from `body`. Don't add `text-primary` to elements just to get these defaults. `--color-paper` (off-white) is the page background. `body` in `@layer base` layers an 8px embossed-dimple pattern, built from CSS gradients, over it, so leave sections transparent if you want the paper to show through.

Borders and outlines default to `--color-primary` (a base-layer rule on `*`), and `--default-border-width` and `--default-outline-width` are 1.25px, so plain `border`, `border-t` etc., `divide-x/y` and `outline` use it. Don't hard-code `border-[1px]`.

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
