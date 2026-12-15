// The site is static files. This Worker does two things before handing over to them: it sends the other hostnames
// to the canonical one, and it takes orders from the checkout page (POST /api/orders) while Shopify is off.
import { validateOrder, type OrderDetails } from "./shared/utils/order.ts";
import { localProduct } from "./shared/utils/product.ts";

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

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  /** Workers KV: one entry per order. */
  ORDERS: { put(key: string, value: string): Promise<void> };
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

/** POST /api/orders: saves the order, emails it to the shop, and answers `{ reference }` so the page can send the
 *  customer to pay. A failed email never fails the order: it is saved first. */
async function placeOrder(request: Request, env: Env, ctx: Context) {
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

  if (!localProduct.availableForSale)
    return json(409, { error: "Sorry, this drop has sold out." });
  const { values, errors } = validateOrder(input);
  if (Object.keys(errors).length) return json(422, { errors });

  const reference = orderReference();
  const placedAt = new Date();
  const record = {
    reference,
    placedAt: placedAt.toISOString(),
    product: `${localProduct.title} (${localProduct.subtitle})`,
    price: localProduct.price,
    ...values,
    status: "Pending payment — check Ziina",
    email: "pending",
  };
  // The key starts with the time, so the dashboard lists orders oldest first.
  const key = `${record.placedAt}_${reference}`;
  const save = () => env.ORDERS.put(key, JSON.stringify(record));
  const notify = async () => {
    record.email = await sendOrderEmail(
      env,
      `New order ${reference}: ${values.name}, ${values.emirate}`,
      orderMessage(reference, placedAt, values),
    );
    const sent = record.email.startsWith("sent");
    // A failure is logged with its error code and the whole order, so the order can be recovered from the logs.
    // A success is logged without any customer details.
    if (sent) console.log("Order email sent", reference, record.email);
    else
      console.error(
        "Order email not sent",
        record.email,
        JSON.stringify(record),
      );
    return sent;
  };

  try {
    await save();
  } catch (error) {
    // Storage is down, so the email is the only copy: wait for it, and fail the order if it fails too,
    // so the customer retries instead of paying for an order nobody received.
    console.error("Order not saved", String(error), JSON.stringify(record));
    return (await notify())
      ? json(200, { reference })
      : json(502, {
          error: "We couldn't place your order. Please try again.",
        });
  }
  // Saved: answer now, and send the email (then record its result) in the background.
  ctx.waitUntil(
    notify()
      .then(save)
      .catch((error) => console.error("Order update failed", String(error))),
  );
  return json(200, { reference });
}

export default {
  fetch(request: Request, env: Env, ctx: Context) {
    const redirect = canonicalRedirect(request);
    if (redirect) return redirect;
    if (new URL(request.url).pathname === "/api/orders")
      return request.method === "POST"
        ? placeOrder(request, env, ctx)
        : json(405, { error: "Method not allowed." });
    return env.ASSETS.fetch(request);
  },
};
