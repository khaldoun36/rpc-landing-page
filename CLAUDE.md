# CLAUDE.md

Storefront for Roasted Positivity Club: Nuxt 4 (`app/` is the srcDir), Tailwind v4, Nuxt UI in unstyled mode, Pinia and `@nuxt/content` v3. Deployed as a static site on Cloudflare, behind one small Worker. It sells through Shopify's Storefront API, or direct as a fallback (own checkout page, payment on Ziina), chosen by `USE_SHOPIFY`. Use pnpm. Prefer the smallest change that fully solves the task (`.claude/skills/ponytail`).

## Commands

- `pnpm dev`, `pnpm build` (static, into `.output/public`), `pnpm preview` (build, then `wrangler dev`), `pnpm test`, `pnpm format`.
- `pnpm run deploy`: build, then `wrangler deploy`. Plain `pnpm deploy` is pnpm's own command.
- Typecheck: `pnpm dlx --package vue-tsc --package typescript@5 vue-tsc -b --noEmit` (TypeScript 7 doesn't work with vue-tsc yet). If it can't find an auto-import, run `pnpm nuxt prepare` first.

## Hosting

- `nitro.preset` is pinned to `static`: every page is prerendered and Nuxt runs nothing on a server. Don't add `server/` routes or per-request rendering without changing that.
- `runtimeConfig.public.shopify` comes from `NUXT_PUBLIC_SHOPIFY_*` in `.env` and is written into the HTML at build time. A Shopify build without those values fails on purpose (the `nitro:build:before` hook in `nuxt.config.ts`).
- `worker.ts` is the only code that runs on Cloudflare: it redirects the other three hostnames to `roastedpositivity.club`, takes orders at `POST /api/orders`, serves the private orders page, and passes everything else to the files. `pnpm dev` doesn't run it, so test orders with `pnpm preview`. To change the canonical hostname, change it there, in `test/worker.test.ts`, and move it to the top of `routes` in `wrangler.jsonc` (`wrangler dev` presents requests as the first route's hostname).
- `wrangler.jsonc` serves `.output/public` as Workers static assets. Files under `/_nuxt/` skip the Worker, which keeps them free of the plan's daily request limit. `public/_headers` sets caching; `public/.assetsignore` keeps `.DS_Store` out of deploys.
- Client-side navigation reads the prerendered `_payload.json` files. A Content query that runs in the browser instead (a page that wasn't prerendered, such as an unknown story slug) downloads a 1 MB SQLite build. The prerenderer finds pages by following links, so every content page must be linked from another page.

## Direct sales and the Shopify switch

- `USE_SHOPIFY` (`.env` or the build environment, read at build time in `nuxt.config.ts`) is the only switch. Anything but `false` means Shopify; `false` is the direct-sales fallback. Keep both paths working: the direct code is switched off, not removed.
- The switch reaches the app as the constant `import.meta.env.USE_SHOPIFY` (a Vite `define`), so the bundler drops the code of the path that is off. Read it into a plain `const`, never through runtime config, or a Shopify build ships the local product and its payment link again.
- The Worker has no switch of its own: `sellsDirect()` in `worker.ts` asks the deployed files for `/checkout` and refuses orders when it isn't there, so the Worker always follows the build it was deployed with.
- Direct: `FeaturedDrop` shows `localProduct` (`shared/utils/product.ts`) and its button links to `/checkout`; the header has no cart; the cart plugin does nothing. With Shopify on, `/checkout` is left out of the build by `pages.pattern`.
- `shared/utils/` is imported by both the app (auto-imported) and `worker.ts` (relative imports, with the `.ts` extension so `node --test` can run them). Keep it free of Nuxt and browser APIs.
- The server never trusts the page: `worker.ts` re-runs `validateOrder` and takes the product and price from `localProduct`, not from the request.
- An order is saved to D1 (`ORDERS_DB`, table in `migrations/`) first, then it is emailed to the shop in the background (the `EMAIL` binding, Cloudflare Email Service) and the result is written back. The customer is sent to pay as soon as the order is saved. A failed write alone never fails an order.
- The orders page (`worker/orders-page.ts`, at the secret `ORDERS_PAGE_PATH`, data at `<path>/orders.json`) is guarded twice: Cloudflare Access in front, and `worker/access.ts` verifying Access's token on every request. Keep that check first in `ordersPage`, and keep it failing closed: no data, and no page, without a valid token. The public `POST /api/orders` must never sit under a path Access protects, or checkout breaks.
- The orders page is one standalone HTML string with inline CSS and JS, no framework. Customer text is untrusted: write it with `textContent` only. It is a `String.raw` template, so it must not contain a backtick or `${`.
- Email delivery depends on account setup, not code: `roastedpositivity.club` must be onboarded for Email Sending, and on the Workers Free plan the `ORDER_EMAIL_TO` address must be a verified destination address. The binding is locked to one recipient (`destination_address` in `wrangler.jsonc`); to change who gets the orders, change that and the secret together. `wrangler dev` only simulates the binding and logs the email.
- `localProduct.price` is a hand-kept copy of the Ziina link's fixed amount. Change both together.
- Stock is `productStock` in `shared/utils/product.ts`: `quantity` orders placed from `since` onwards, counted from the `orders` table, never stored as a number that could drift. The Worker enforces it inside the order's `INSERT … SELECT … WHERE (count) < quantity`, one statement, so concurrent orders can't oversell; keep it that way. The pages only display it: `useInStock()` asks `GET /api/stock` in the browser (yes or no, never the count) and treats no answer as yes. `productStock` is its own export so the number stays out of the client bundle; don't read it from app code.
- The product photos in `public/images/products/` are resized copies; the full-size originals in `public/images/` are kept out of deploys by `.assetsignore` and out of git by `.gitignore`, so they exist only on the machine they were added on.

## Conventions

- Pages: `app/pages/<route>/index.vue`, with page-only components in `app/pages/<route>/components/`. Those are not auto-imported, so import them explicitly. `pages.pattern` keeps them from becoming routes; don't use `ignore` for that, it breaks HMR. Shared components go in `app/components/`. The homepage is the route group `app/pages/(home)/`. Each page owns its `<main class="grid-layout">`.
- `UButton` for every link and button, never `<button>`, `<a>` or `NuxtLink`. The `nav` and `cta` variants are in `app/app.config.ts`. Don't define `solid`: it's Nuxt UI's default variant and would style every button. Icon-only buttons need an `aria-label`. A template ref on a `UButton` is a component instance, so use `.$el`.
- Nuxt UI registers Tailwind, `@nuxt/fonts` and `@nuxt/icon` itself; don't add them as modules. In unstyled mode components arrive with no classes, so `UDrawer`, `UCarousel` and the like need their layout classes through the `ui` prop.
- The theme is the `@theme` block in `app/assets/css/main.css`; there is no `tailwind.config.js`. Use colour tokens only, never hard-coded colours: `primary` (Espresso), `paper` (Vanilla) and `accent-001` to `accent-005` (Tangerine, Butter Yellow, Terracotta, Olive, Teal).
- Contrast, for body-size text. On Vanilla: Espresso, Terracotta and Teal pass; Tangerine and Olive are for large text or decoration; Butter Yellow is a background only. On an accent background: Espresso text on Tangerine and Butter Yellow, Vanilla text on Terracotta, Teal and Olive (Olive is 4.15:1, a little short).
- The type scale is replaced: `text-xs` to `text-xl`, then `text-display-xs`, `-sm` and `-md`. `text-base` and `text-2xl` upward don't exist.
- Borders and outlines default to Espresso at 0.75px. Write plain `border`; never `border-[1px]` or a border colour.
- Layout: `.grid-layout` is a breakout grid. Children sit in the content column; `.breakout` is the wider one. A bordered section uses `breakout grid grid-cols-subgrid`, with its content in a `col-[content-container]` child.
- Motion: anything that swaps background and text colour uses `transition-invert`. Pressable buttons add `active:scale-[0.97]`. Keyboard focus never fades. Add `motion-reduce:` to anything that moves.
- Prices are integer fils (1/100 AED): `toFils()` converts Shopify amounts and `formatPrice()` displays them. Prices include VAT; `splitVat()` extracts it from a total and never adds it.

## Gotchas

- Story frontmatter: `date` must be a quoted `"YYYY-MM-DD"`. Unquoted YAML dates become Date objects and fail the schema. Use `z` from `@nuxt/content`, not a separate zod install.
- `StoryCard`: an `absolute inset-0` span inside "Read more" makes the whole card clickable. Keep every element between the `<article>` and that link unpositioned, and never scale the link. The hover accents are whole static class strings, because Tailwind can't see assembled ones, so a new accent token has to be added to that list by hand.
- `MarkerHighlight`: the parent heading needs `isolate`, punctuation stays outside it, and it can't wrap, so use it for a few words only.
- `YourStories`: don't hide carousel slides with CSS. Embla measures hidden slides as 0 and disables the arrows. The desktop limit of 5 slices the list after mount instead.
- Header: the mobile menu drawer is portalled into `#__nuxt`, because Nuxt UI makes that element `isolate` and a body portal would cover the header. The scroll lock sets `body { pointer-events: none }`, so the header, the drawer and the cart overlay carry `pointer-events-auto`. `reka-ui` is pinned to the version Nuxt UI uses.
- Cart (`app/stores/cart.ts`): edits change `items` at once, then `sync()` brings the Shopify cart in line, and Shopify's answer replaces the local state. Shopify reports an expired cart as a `userError` on `cartId` plus an unrelated empty cart, not as `cart: null`. On page load, a cart Shopify no longer has clears the items, because it was probably checked out.
- `FREE_SHIPPING_THRESHOLD` and `SHIPPING_FEE` in the cart store are hand-kept copies of Shopify's shipping settings. Checkout charges what Shopify says, so change both places together.
- Never read `localStorage` inside the store. `app/plugins/cart-storage.client.ts` restores the cart after `app:mounted`, so hydration matches the prerendered empty cart.
- Form controls are native `<input>`, `<select>` and `<textarea>` (see `app/pages/checkout/`); only links and buttons go through `UButton`.
- Shopify is called only from the browser (`useShopify()`, plain `$fetch`, no SDK). `FeaturedDrop` fetches with `server: false`, so a build never bakes in a price or stock level. Only the public Storefront token may be used anywhere.
- For the same reason a Shopify build's home page gets the product's title and description in the browser. Its HTML, which link previews read, carries the site-wide ones from `app.head` in `nuxt.config.ts`.
- Shopify counts stock per buyer country: only locations whose shipping rates reach that country. Every cart is created as a UAE buyer, so `FeaturedDrop` asks with `@inContext(country: AE)`; without it Shopify counts every location and the page offers what the cart refuses. Stock moved to a location with no UAE rates shows as sold out.
- Shopify answers an add it can't fill with a smaller quantity (0 when sold out) and no error. `apply()` drops the empty line and `sync()` tells the shopper.
- Cart in several tabs: a tab that hears another tab's change (the `storage` event) only copies it with `cart.mirror()`. It makes no Shopify request and saves nothing back. Anything more sets open tabs off against each other; with three tabs, one click became thousands of requests.
- Footer: the Spotify iframe is 24px taller than its 352px `overflow-hidden` frame and shifted up 12px, which crops the player's rounded corners.
- There are no real stories yet. The `community-story-NN.md` files are templates that `content.config.ts` excludes, so the homepage section and `/stories` show `StoriesComingSoon` in place of the cards. A story file under any other name brings the cards back. The footer's social links are still placeholders.
