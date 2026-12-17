// The site is static files. This Worker does three things before handing over to them: it sends the other
// hostnames to the canonical one, it takes orders from the checkout page (POST /api/orders) while Shopify is off,
// and it serves the private orders page to people signed in through Cloudflare Access. The orders page stays
// with Shopify on: it is where the direct orders are kept.
import { validateOrder, type OrderDetails } from "./shared/utils/order.ts";
import { localProduct, productStock as stock } from "./shared/utils/product.ts";
import { accessIdentity, type AccessConfig } from "./worker/access.ts";
import { ORDERS_PAGE_HTML } from "./worker/orders-page.ts";

const CANONICAL_HOST = "roastedpositivity.club";
const OTHER_HOSTS = new Set([
  "www.roastedpositivity.club",
  "roastedpositivityclub.com",
  "www.roastedpositivityclub.com",
]);

/** A redirect to the same path and query on the canonical host, or nothing for a hostname that isn't listed
 *  (so localhost, workers.dev and preview URLs are served as they are). */
export function canonicalRedirect(request: Request): Response | undefined {
  const url = new URL(request.url);
  if (!OTHER_HOSTS.has(url.hostname)) return;
  url.protocol = "https:";
  url.hostname = CANONICAL_HOST;
  url.port = "";
  // A 301 lets clients turn a POST into a GET and drop its body; a 308 doesn't.
  const isRead = request.method === "GET" || request.method === "HEAD";
  return Response.redirect(url.href, isRead ? 301 : 308);
}

/** The columns of the `orders` table (migrations/), in the one order every query here uses. */
const ORDER_COLUMNS = [
  "reference",
  "placed_at",
  "name",
  "phone",
  "emirate",
  "area",
  "building",
  "unit",
  "notes",
  "product",
  "quantity",
  "total",
  "payment_status",
  "email_status",
] as const;
type OrderRow = Record<(typeof ORDER_COLUMNS)[number], string | number>;

interface Statement {
  bind(...values: unknown[]): Statement;
  run(): Promise<{ meta: { changes: number } }>;
  all(): Promise<{ results: unknown[] }>;
  first<T>(): Promise<T | null>;
}

interface Env extends AccessConfig {
  ASSETS: { fetch(request: Request): Promise<Response> };
  /** D1: one row per order. */
  ORDERS_DB: { prepare(sql: string): Statement };
  /** Secret: the path of the private orders page, "orders-" plus at least 12 random characters. */
  ORDERS_PAGE_PATH?: string;
  ORDER_LIMIT: {
    limit(options: { key: string }): Promise<{ success: boolean }>;
  };
  /** Cloudflare Email Service. On the Workers Free plan it only delivers to destination addresses verified on the
   *  account, and the sender's domain must be onboarded for Email Sending. */
  EMAIL: {
    send(message: {
      to: string;
      from: { email: string; name: string };
      subject: string;
      text: string;
    }): Promise<{ messageId: string }>;
  };
  /** Secret: the address that receives the order emails. */
  ORDER_EMAIL_TO?: string;
}

interface Context {
  waitUntil(promise: Promise<unknown>): void;
}

const json = (status: number, body: object) =>
  Response.json(body, { status, headers: { "Cache-Control": "no-store" } });

/** "RPC-7K2QF": five characters from an alphabet without look-alikes (no 0/O, 1/I/L). */
function orderReference() {
  const alphabet = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
  const random = crypto.getRandomValues(new Uint8Array(5));
  return `RPC-${[...random].map((n) => alphabet[n % alphabet.length]).join("")}`;
}

export function orderMessage(
  reference: string,
  placedAt: Date,
  order: OrderDetails,
) {
  const when = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Dubai",
    dateStyle: "medium",
    timeStyle: "short",
  }).format(placedAt);
  return [
    `New order ${reference}`,
    `${when} (Dubai time)`,
    "",
    `${localProduct.title} (${localProduct.subtitle}): AED ${localProduct.price / 100}`,
    "",
    `Name: ${order.name}`,
    `Phone: ${order.phone}`,
    `Address: ${order.unit}, ${order.building}, ${order.area}, ${order.emirate}`,
    `Delivery notes: ${order.notes || "none"}`,
    "",
    "Status: Pending payment — check Ziina",
  ].join("\n");
}

/** Emails the order to the shop. Never throws: the result ("sent…" or "failed…") goes into the order record. */
async function sendOrderEmail(env: Env, subject: string, text: string) {
  if (!env.ORDER_EMAIL_TO) return "failed: ORDER_EMAIL_TO is not set";
  try {
    const { messageId } = await env.EMAIL.send({
      to: env.ORDER_EMAIL_TO,
      from: { email: `orders@${CANONICAL_HOST}`, name: "RPC orders" },
      subject,
      text,
    });
    return `sent: ${messageId}`;
  } catch (error) {
    // Email Service errors carry a code, such as E_RECIPIENT_PLAN_RESTRICTED for an unverified address.
    const { code, message } = error as { code?: string; message?: string };
    return `failed: ${code ?? "error"} ${message ?? ""}`.trim();
  }
}

/** How many bags of the current stock are still free: every order placed since `stock.since` takes one. */
async function stockLeft(env: Env) {
  if (stock.quantity <= 0) return 0;
  const row = await env.ORDERS_DB.prepare(
    "SELECT COUNT(*) AS taken FROM orders WHERE placed_at >= ?",
  )
    .bind(stock.since)
    .first<{ taken: number }>();
  return Math.max(0, stock.quantity - (row?.taken ?? 0));
}

/** GET /api/stock: whether the product can be ordered right now, so the prerendered pages can show "Buy Now" or
 *  "Out of Stock". Only yes or no: how many are left is the shop's business (the orders page shows it). */
async function stockStatus(env: Env) {
  try {
    return json(200, { available: (await stockLeft(env)) > 0 });
  } catch (error) {
    // Can't tell: let people try. Placing the order is where stock is really enforced.
    console.error("Stock not read", String(error));
    return json(200, { available: true });
  }
}

/** Whether the deployed site sells direct. A Shopify build (USE_SHOPIFY in nuxt.config.ts) has no /checkout page,
 *  and then no order may be taken either. Asking the files keeps the Worker in step with the pages it was deployed
 *  with, so there is no second switch to forget. */
async function sellsDirect(request: Request, env: Env) {
  const page = await env.ASSETS.fetch(
    new Request(new URL("/checkout", request.url), { method: "HEAD" }),
  );
  return page.ok;
}

/** POST /api/orders: saves the order if there is stock, emails it to the shop, and answers `{ reference }` so the
 *  page can send the customer to pay. A failed email never fails the order: it is saved first. */
async function placeOrder(request: Request, env: Env, ctx: Context) {
  // With Shopify on, only a checkout page left open from before the switch can still post here.
  if (!(await sellsDirect(request, env)))
    return json(410, {
      error: "This checkout has closed. Please start again from the home page.",
    });
  // JSON only: another website can't make a visitor's browser post JSON here without a CORS preflight, which fails.
  if (!request.headers.get("content-type")?.includes("application/json"))
    return json(415, { error: "Unsupported request." });
  if (Number(request.headers.get("content-length")) > 10_000)
    return json(413, { error: "That's too much text. Please shorten it." });
  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  if (!(await env.ORDER_LIMIT.limit({ key: ip })).success)
    return json(429, {
      error: "Too many attempts. Please wait a minute and try again.",
    });

  const body: unknown = await request.json().catch(() => null);
  if (typeof body !== "object" || body === null)
    return json(400, { error: "Unsupported request." });
  const input = body as Record<string, unknown>;
  // Honeypot: people never see this field, bots fill it in. Answer as if it worked.
  if (input.website) return json(200, { reference: "RPC-00000" });

  const { values, errors } = validateOrder(input);
  if (Object.keys(errors).length) return json(422, { errors });

  const reference = orderReference();
  const placedAt = new Date();
  const record: OrderRow = {
    reference,
    placed_at: placedAt.toISOString(),
    ...values,
    product: `${localProduct.title} (${localProduct.subtitle})`,
    quantity: 1, // one bag per order: the Ziina link charges a fixed amount
    total: localProduct.price,
    payment_status: "pending",
    email_status: "pending",
  };
  // The order is only inserted while fewer than `stock.quantity` orders have been placed since `stock.since`.
  // Counting and inserting are one statement, so two customers can never both get the last bag.
  // The column names are constants from this file; every value is bound, never spliced into the SQL.
  const save = () =>
    env.ORDERS_DB.prepare(
      `INSERT INTO orders (${ORDER_COLUMNS.join(", ")})
       SELECT ${ORDER_COLUMNS.map(() => "?").join(", ")}
       WHERE (SELECT COUNT(*) FROM orders WHERE placed_at >= ?) < ?`,
    )
      .bind(
        ...ORDER_COLUMNS.map((column) => record[column]),
        stock.since,
        stock.quantity,
      )
      .run();
  const saveEmailResult = () =>
    env.ORDERS_DB.prepare(
      "UPDATE orders SET email_status = ? WHERE reference = ?",
    )
      .bind(record.email_status, reference)
      .run();
  const notify = async () => {
    const result = await sendOrderEmail(
      env,
      `New order ${reference}: ${values.name}, ${values.emirate}`,
      orderMessage(reference, placedAt, values),
    );
    record.email_status = result;
    const sent = result.startsWith("sent");
    // A failure is logged with its error code and the whole order, so the order can be recovered from the logs.
    // A success is logged without any customer details.
    if (sent) console.log("Order email sent", reference, result);
    else console.error("Order email not sent", result, JSON.stringify(record));
    return sent;
  };

  let inserted: boolean;
  try {
    inserted = (await save()).meta.changes > 0;
  } catch (error) {
    // A failed write never fails the order by itself. But the email is then the only copy, so wait for it, and
    // fail the order only if that fails too: the customer retries instead of paying for an order nobody received.
    // (Stock can't be checked or counted while the database is down, so this order is on top of it.)
    console.error("Order not saved", String(error), JSON.stringify(record));
    return (await notify())
      ? json(200, { reference })
      : json(502, {
          error: "We couldn't place your order. Please try again.",
        });
  }
  if (!inserted)
    return json(409, {
      error: "Sorry, we're out of stock right now. Please check back soon.",
    });
  // Saved: answer now, and send the email (then record its result) in the background.
  ctx.waitUntil(
    notify()
      .then(saveEmailResult)
      .catch((error) => console.error("Order update failed", String(error))),
  );
  return json(200, { reference });
}

/** Which part of the private orders page a path is: the page ("/orders-…"), its data ("/orders-…/orders.json"),
 *  or neither. Without the ORDERS_PAGE_PATH secret, or with one short enough to guess, the page doesn't exist. */
function ordersRoute(pathname: string, env: Env) {
  if (!/^orders-[a-z0-9]{12,}$/.test(env.ORDERS_PAGE_PATH ?? "")) return null;
  const page = `/${env.ORDERS_PAGE_PATH}`;
  if (pathname === page) return "page";
  return pathname === `${page}/orders.json` ? "data" : null;
}

// Sent with every answer from the orders page, refusals included: keep it out of search engines, caches and
// Referer headers (the path is part of what keeps the page private).
const PRIVATE_HEADERS = {
  "X-Robots-Tag": "noindex, nofollow",
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

/** The orders page and its data. Cloudflare Access stands in front of both paths; the token it issues is checked
 *  again here, before anything else, so nothing is ever returned without it. */
async function ordersPage(request: Request, env: Env, route: "page" | "data") {
  if (!(await accessIdentity(request, env)))
    return new Response("Forbidden", { status: 403, headers: PRIVATE_HEADERS });
  if (request.method !== "GET")
    return new Response("Method not allowed", {
      status: 405,
      headers: PRIVATE_HEADERS,
    });
  if (route === "page")
    return new Response(ORDERS_PAGE_HTML, {
      headers: {
        ...PRIVATE_HEADERS,
        "Content-Type": "text/html; charset=utf-8",
        // The page needs only its own inline style and script, and to fetch its data from this site.
        "Content-Security-Policy":
          "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      },
    });
  // shortcut: the newest 1,000 orders in one answer, searched in the browser; page through them when there are more.
  const [{ results }, left] = await Promise.all([
    env.ORDERS_DB.prepare(
      `SELECT ${ORDER_COLUMNS.join(", ")} FROM orders ORDER BY placed_at DESC LIMIT 1000`,
    ).all(),
    stockLeft(env),
  ]);
  return Response.json(
    { orders: results, stock: { quantity: stock.quantity, left } },
    { headers: PRIVATE_HEADERS },
  );
}

export default {
  fetch(request: Request, env: Env, ctx: Context) {
    const redirect = canonicalRedirect(request);
    if (redirect) return redirect;
    const { pathname } = new URL(request.url);
    if (pathname === "/api/orders")
      return request.method === "POST"
        ? placeOrder(request, env, ctx)
        : json(405, { error: "Method not allowed." });
    if (pathname === "/api/stock")
      return request.method === "GET"
        ? stockStatus(env)
        : json(405, { error: "Method not allowed." });
    const route = ordersRoute(pathname, env);
    if (route) return ordersPage(request, env, route);
    return env.ASSETS.fetch(request);
  },
};
