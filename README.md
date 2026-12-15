# Roasted Positivity Club

The storefront at [roastedpositivity.club](https://roastedpositivity.club): a static Nuxt 4 site on Cloudflare, with one small Worker (`worker.ts`) in front of it.

It can sell in two ways, chosen by one switch:

- **Direct (the default).** The product is the local one in `shared/utils/product.ts`. "Buy Now" opens `/checkout`, the form is posted to the Worker, which saves the order and emails it to the shop, and the customer pays through a fixed-amount Ziina link. One bag per order.
- **Shopify (`USE_SHOPIFY=true`).** Product, cart and checkout come from Shopify's Storefront API, called straight from the browser.

## Setup

Needs Node 22.18 or newer and pnpm.

```bash
pnpm install
```

Direct sales need no `.env`. To sell through Shopify instead, create a `.env` file (git-ignored) with the switch and the store's public Storefront values, then rebuild and redeploy:

```
USE_SHOPIFY=true
NUXT_PUBLIC_SHOPIFY_STORE_DOMAIN=<store>.myshopify.com
NUXT_PUBLIC_SHOPIFY_STOREFRONT_TOKEN=<public Storefront API token>
NUXT_PUBLIC_SHOPIFY_API_VERSION=2026-10
```

Remove the `USE_SHOPIFY` line (or set it to anything but `true`) to go back to direct sales. The switch is read when the site is built.

## Commands

| Command           | What it does                                                                  |
| ----------------- | ----------------------------------------------------------------------------- |
| `pnpm dev`        | Dev server at http://localhost:3000                                           |
| `pnpm build`      | Static build into `.output/public`; with Shopify on, fails without its values |
| `pnpm preview`    | Build, then serve it locally the way Cloudflare does (http://localhost:8787)  |
| `pnpm test`       | Tests for the price maths, the checkout form rules and the Worker             |
| `pnpm format`     | Prettier                                                                      |
| `pnpm run deploy` | Build and publish to Cloudflare                                               |

## Deploying

Run `pnpm exec wrangler login` once, then `pnpm run deploy` (not `pnpm deploy`, which is pnpm's own command). It builds with the values in `.env` and uploads the files. `wrangler.jsonc` holds the Worker name and the four hostnames. `worker.ts` redirects three of them to `roastedpositivity.club` and takes orders at `POST /api/orders`.

`pnpm dev` doesn't run the Worker, so placing an order only works under `pnpm preview` or on Cloudflare.

To deploy from Cloudflare's Workers Builds instead, add the three variables as build variables there, with `pnpm run build` as the build command and `npx wrangler deploy` as the deploy command.

## Orders (direct sales)

Every order is saved in the Worker's KV namespace (`ORDERS`) before anything else happens, so an email that fails loses nothing. Each entry records whether its email was sent. To read them: Cloudflare dashboard → Storage & Databases → KV → the namespace bound to `rpc-storefront`, or `pnpm exec wrangler kv key list --binding ORDERS --remote`. Failed emails are also in the Worker's logs.

Orders hold customers' names, phone numbers and addresses. Delete entries you no longer need.

To change the product, its price or its photos, edit `shared/utils/product.ts`. The price there must match the amount of the Ziina link, because the link is what charges the customer.

## Secrets

The Worker needs one:

| Secret           | Value                                      |
| ---------------- | ------------------------------------------ |
| `ORDER_EMAIL_TO` | The address that receives the order emails |

Set it with `pnpm exec wrangler secret put ORDER_EMAIL_TO`, or in the dashboard under the Worker's Settings → Variables and Secrets (type: Secret). It must be the same address as `destination_address` on the `send_email` binding in `wrangler.jsonc`: the binding refuses any other recipient. For `pnpm preview`, put it in a git-ignored `.dev.vars` file as `ORDER_EMAIL_TO=<that address>`; local runs only log the email, they don't send it. Without the secret, orders are still saved, just not emailed.

The email goes out through Cloudflare Email Service, which needs two things set up on the Cloudflare account, once:

- `roastedpositivity.club` onboarded for Email Sending (`pnpm exec wrangler email sending enable roastedpositivity.club`), because orders are sent from `orders@roastedpositivity.club`.
- On the Workers Free plan, the recipient added and verified as a destination address (`pnpm exec wrangler email routing addresses create <address>`, then the link in the email Cloudflare sends). The Paid plan can send to any address.

The three Shopify values are not secrets: the build writes them into every page so the browser can call Shopify. That is why only the public Storefront token belongs in them. Never put an Admin API token, or anything else private, in a `NUXT_PUBLIC_` variable.
