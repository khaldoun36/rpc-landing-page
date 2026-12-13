# Roasted Positivity Club

The storefront at [roastedpositivity.club](https://roastedpositivity.club): a static Nuxt 4 site on Cloudflare that sells through Shopify's Storefront API. Product, cart and checkout calls go from the browser straight to Shopify; there is no server.

## Setup

Needs Node 22.18 or newer and pnpm.

```bash
pnpm install
```

Create a `.env` file (git-ignored) with the store's public Storefront values:

```
NUXT_PUBLIC_SHOPIFY_STORE_DOMAIN=<store>.myshopify.com
NUXT_PUBLIC_SHOPIFY_STOREFRONT_TOKEN=<public Storefront API token>
NUXT_PUBLIC_SHOPIFY_API_VERSION=2026-10
```

## Commands

| Command           | What it does                                                                 |
| ----------------- | ---------------------------------------------------------------------------- |
| `pnpm dev`        | Dev server at http://localhost:3000                                          |
| `pnpm build`      | Static build into `.output/public`; fails if the Shopify values are missing  |
| `pnpm preview`    | Build, then serve it locally the way Cloudflare does (http://localhost:8787) |
| `pnpm test`       | Tests for the price maths                                                    |
| `pnpm format`     | Prettier                                                                     |
| `pnpm run deploy` | Build and publish to Cloudflare                                              |

## Deploying

Run `pnpm exec wrangler login` once, then `pnpm run deploy` (not `pnpm deploy`, which is pnpm's own command). It builds with the values in `.env` and uploads the files. `wrangler.jsonc` holds the Worker name and the four hostnames. `worker.ts` redirects three of them to `roastedpositivity.club`; it does nothing else.

To deploy from Cloudflare's Workers Builds instead, add the three variables as build variables there, with `pnpm run build` as the build command and `npx wrangler deploy` as the deploy command.

## Secrets

There are none. The three Shopify values are public: the build writes them into every page so the browser can call Shopify. That is why only the public Storefront token belongs in them. Never put an Admin API token, or anything else private, in a `NUXT_PUBLIC_` variable.
