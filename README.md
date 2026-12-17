# Roasted Positivity Club

The storefront at [roastedpositivity.club](https://roastedpositivity.club): a static Nuxt 4 site on Cloudflare, with one small Worker (`worker.ts`) in front of it.

It can sell in two ways, chosen by one switch:

- **Shopify (the default).** Product, price, stock, cart and checkout come from Shopify's Storefront API, called straight from the browser. Shopify takes the payment and holds the orders.
- **Direct (`USE_SHOPIFY=false`), the fallback.** The product is the local one in `shared/utils/product.ts`. "Buy Now" opens `/checkout`, the form is posted to the Worker, which saves the order and emails it to the shop, and the customer pays through a fixed-amount Ziina link. One bag per order.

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

Shopify supports each API version for about a year (`2026-10` until October 2027) and then answers with a newer one, which can break a query without warning. Move the version on before that.

To fall back to direct sales, add `USE_SHOPIFY=false` to `.env`, then rebuild and redeploy. Remove the line to return to Shopify. The switch is read when the site is built, and each build carries only its own path: a Shopify build has no `/checkout` page and no trace of the local product or its payment link. The Worker follows the build it is deployed with: it takes orders only when the site has the `/checkout` page. A direct build doesn't need the three Shopify values.

## Commands

| Command           | What it does                                                                 |
| ----------------- | ---------------------------------------------------------------------------- |
| `pnpm dev`        | Dev server at http://localhost:3000                                          |
| `pnpm build`      | Static build into `.output/public`; a Shopify build fails without its values |
| `pnpm preview`    | Build, then serve it locally the way Cloudflare does (http://localhost:8787) |
| `pnpm test`       | Tests for the price maths, the checkout form rules and the Worker            |
| `pnpm format`     | Prettier                                                                     |
| `pnpm run deploy` | Build and publish to Cloudflare                                              |

## Deploying

Run `pnpm exec wrangler login` once, then `pnpm run deploy` (not `pnpm deploy`, which is pnpm's own command). It builds with the values in `.env` and uploads the files. `wrangler.jsonc` holds the Worker name and the four hostnames. `worker.ts` redirects three of them to `roastedpositivity.club`, serves the private orders page and, with direct sales on, takes orders at `POST /api/orders`.

`pnpm dev` doesn't run the Worker, so placing a direct order only works under `pnpm preview` or on Cloudflare. The Shopify cart works in both.

To deploy from Cloudflare's Workers Builds instead, add the three variables (and `USE_SHOPIFY=false`, for direct sales) as build variables there, with `pnpm run build` as the build command and `npx wrangler deploy` as the deploy command.

## Orders (direct sales)

Orders placed through Shopify are in Shopify's admin. This section is about direct orders, which stay where they are when Shopify is on: the orders page keeps working either way.

Every direct order is saved in the D1 database `rpc-orders` before anything else happens, so an email that fails loses nothing. Each row records whether its email was sent. Failed emails are also in the Worker's logs.

The table is defined in `migrations/`. After adding a migration, run `pnpm exec wrangler d1 migrations apply rpc-orders --remote` (and `--local` for `pnpm preview`).

### The orders page

The shop's owners read the orders on a private page that the Worker serves: a table, newest first, with search and CSV export. Its address is `https://roastedpositivity.club/<ORDERS_PAGE_PATH>`; the path is a secret, not in this repo.

Two locks keep it private, and the path is only a third layer on top:

1. **Cloudflare Access** stands in front of the page and its data. Only the people in its policy can sign in, with a one-time code sent to their email.
2. **The Worker** checks the token Access issues on every request (`worker/access.ts`) and answers 403 without a valid one. Until `ACCESS_TEAM_DOMAIN` and `ACCESS_AUD` are set, it answers 403 to everyone.

To set Access up (Zero Trust dashboard, once): add **One-time PIN** as a login method; create a policy that allows the owners' emails; create a self-hosted application for `roastedpositivity.club` with the path `<ORDERS_PAGE_PATH>*` (the `*` covers the data path) and attach the policy. Then copy the application's AUD tag and the team domain into the two secrets below.

The payment status never changes by itself: the site can't hear back from Ziina, so check payments there.

Orders hold customers' names, phone numbers and addresses. Delete rows you no longer need (`pnpm exec wrangler d1 execute rpc-orders --remote --command "DELETE FROM orders WHERE reference = 'RPC-…'"`).

To change the product, its price or its photos, edit `shared/utils/product.ts`.

### Stock

`productStock` in the same file says how many bags can be ordered: `quantity` orders placed from `since` onwards. The Worker counts them and refuses the rest, so the last bag can't be sold twice, and the pages switch to "Out of Stock" by themselves. The orders page shows how many are left.

- **Restock:** set `quantity` to the number of bags you have and `since` to the current time in UTC (`node -e 'console.log(new Date().toISOString())'`), then redeploy.
- **Close the shop:** set `quantity` to `0` and redeploy.
- An order takes a bag as soon as it is placed, whether or not it is paid. Deleting an order's row gives the bag back. The price there must match the amount of the Ziina link, because the link is what charges the customer.

## Secrets

The Worker needs four:

| Secret               | Value                                                                    |
| -------------------- | ------------------------------------------------------------------------ |
| `ORDER_EMAIL_TO`     | The address that receives the order emails                               |
| `ORDERS_PAGE_PATH`   | The orders page's path: `orders-` plus at least 12 random letters/digits |
| `ACCESS_TEAM_DOMAIN` | The Zero Trust team domain, `<team>.cloudflareaccess.com`                |
| `ACCESS_AUD`         | The AUD tag of the Access application that protects the orders page      |

Set each with `pnpm exec wrangler secret put <NAME>`, or in the dashboard under the Worker's Settings → Variables and Secrets (type: Secret). `ORDER_EMAIL_TO` must be the same address as `destination_address` on the `send_email` binding in `wrangler.jsonc`: the binding refuses any other recipient. For `pnpm preview`, put it in a git-ignored `.dev.vars` file as `ORDER_EMAIL_TO=<that address>`; local runs only log the email, they don't send it. Without the secret, orders are still saved, just not emailed.

The email goes out through Cloudflare Email Service, which needs two things set up on the Cloudflare account, once:

- `roastedpositivity.club` onboarded for Email Sending (`pnpm exec wrangler email sending enable roastedpositivity.club`), because orders are sent from `orders@roastedpositivity.club`.
- On the Workers Free plan, the recipient added and verified as a destination address (`pnpm exec wrangler email routing addresses create <address>`, then the link in the email Cloudflare sends). The Paid plan can send to any address.

The three Shopify values are not secrets: the build writes them into every page so the browser can call Shopify. That is why only the public Storefront token belongs in them. Never put an Admin API token, or anything else private, in a `NUXT_PUBLIC_` variable.
