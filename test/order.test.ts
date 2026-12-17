// The checkout form rules (shared/utils/order.ts) and the order route in worker.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeUaeMobile, validateOrder } from "../shared/utils/order.ts";
import { productStock } from "../shared/utils/product.ts";
import worker from "../worker.ts";

const VALID = {
  name: "  Aisha   Khan ",
  phone: "050 123 4567",
  emirate: "Dubai",
  area: "Al Barsha",
  building: "Tower 2",
  unit: "1204",
  notes: "Call on arrival\nGate code 12",
};

test("UAE mobile numbers are accepted in the usual spellings and normalised", () => {
  for (const input of [
    "+971 50 123 4567",
    "050 123 4567",
    "0501234567",
    "501234567",
    "971501234567",
    "00971 50 123 4567",
    "+971 (0)50-123-4567",
  ])
    assert.equal(normalizeUaeMobile(input), "+971501234567", input);
  for (const input of [
    "",
    "04 123 4567", // landline
    "050 123 456", // too short
    "050 123 45678", // too long
    "+44 7700 900123",
    "050 abc 4567",
  ])
    assert.equal(normalizeUaeMobile(input), null, input);
});

test("validateOrder requires everything but the notes and tidies what it accepts", () => {
  assert.deepEqual(Object.keys(validateOrder({}).errors).sort(), [
    "area",
    "building",
    "emirate",
    "name",
    "phone",
    "unit",
  ]);

  const { values, errors } = validateOrder(VALID);
  assert.deepEqual(errors, {});
  assert.equal(values.name, "Aisha Khan");
  assert.equal(values.phone, "+971501234567");
  assert.equal(values.notes, "Call on arrival\nGate code 12");

  assert.ok(validateOrder({ ...VALID, emirate: "Atlantis" }).errors.emirate);
  assert.ok(validateOrder({ ...VALID, name: "x".repeat(101) }).errors.name);
  assert.ok(validateOrder({ ...VALID, notes: "x".repeat(501) }).errors.notes);
  assert.ok(validateOrder({ ...VALID, name: 42 }).errors.name);
});

// A stand-in for the Worker's bindings: `saved` is the orders table (by reference), `emails` what was handed to
// the email binding, `pending` what was handed to waitUntil. `taken` is how many orders the current stock has
// already had before the test starts; the insert is refused, as the real statement is, once stock is used up.
type Email = {
  to: string;
  from: { email: string };
  subject: string;
  text: string;
};
function setup(overrides: object = {}, taken = 0) {
  const saved = new Map<string, Record<string, unknown>>();
  const emails: Email[] = [];
  const pending: Promise<unknown>[] = [];
  const env = {
    ASSETS: { fetch: async () => new Response("asset") },
    ORDERS_DB: {
      prepare: (sql: string) => ({
        bind: (...values: unknown[]) => ({
          first: async () => ({ taken: taken + saved.size }),
          run: async () => {
            if (sql.startsWith("UPDATE orders SET email_status")) {
              const [email_status, reference] = values as [string, string];
              saved.set(reference, { ...saved.get(reference), email_status });
              return { meta: { changes: 1 } };
            }
            // INSERT … SELECT <a value per column> WHERE (orders since ?) < ?
            const columns = /\(([^)]+)\)/.exec(sql)![1]!.split(", ");
            assert.equal(values.length, columns.length + 2, sql);
            const [since, quantity] = values.slice(-2);
            assert.equal(since, productStock.since);
            if (taken + saved.size >= Number(quantity))
              return { meta: { changes: 0 } };
            const row = Object.fromEntries(
              columns.map((c, i) => [c, values[i]]),
            );
            saved.set(String(row.reference), row);
            return { meta: { changes: 1 } };
          },
        }),
      }),
    },
    ORDER_LIMIT: { limit: async () => ({ success: true }) },
    EMAIL: {
      send: async (email: Email) => {
        emails.push(email);
        return { messageId: "msg-1" };
      },
    },
    ORDER_EMAIL_TO: "shop@example.com",
    ...overrides,
  };
  const post = (body: unknown, headers: Record<string, string> = {}) =>
    worker.fetch(
      new Request("https://roastedpositivity.club/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: JSON.stringify(body),
      }),
      env as never,
      { waitUntil: (p: Promise<unknown>) => void pending.push(p) },
    );
  const get = (path: string) =>
    worker.fetch(
      new Request(`https://roastedpositivity.club${path}`),
      env as never,
      { waitUntil() {} },
    );
  const records = () => [...saved.values()];
  return { saved, emails, pending, post, get, records };
}

// What the email binding does when it can't send: it throws an Error that has a `code`.
const emailFails = (code: string) => ({
  EMAIL: {
    send: async () => {
      throw Object.assign(new Error("not sent"), { code });
    },
  },
});

test("a valid order is saved, emailed to the shop and answered with a reference", async (t) => {
  const logged = t.mock.method(console, "log", () => {});
  const { emails, pending, post, records } = setup();

  const res = await post(VALID);
  assert.equal(res.status, 200);
  const { reference } = (await res.json()) as { reference: string };
  assert.match(reference, /^RPC-[2-9A-Z]{5}$/);
  await Promise.all(pending);

  const [record] = records();
  assert.deepEqual(record, {
    reference,
    placed_at: record!.placed_at,
    name: "Aisha Khan",
    phone: "+971501234567",
    emirate: "Dubai",
    area: "Al Barsha",
    building: "Tower 2",
    unit: "1204",
    notes: "Call on arrival\nGate code 12",
    product: "Drop 001 (House Blend · 250g)",
    quantity: 1,
    total: 8900,
    payment_status: "pending",
    email_status: "sent: msg-1",
  });
  assert.match(String(record!.placed_at), /^\d{4}-\d\d-\d\dT[\d:.]+Z$/);
  // The success line names the order but carries no customer details.
  assert.deepEqual(logged.mock.calls[0]!.arguments, [
    "Order email sent",
    reference,
    "sent: msg-1",
  ]);

  const [email] = emails;
  assert.equal(emails.length, 1);
  assert.equal(email!.to, "shop@example.com");
  assert.equal(email!.from.email, "orders@roastedpositivity.club");
  assert.equal(email!.subject, `New order ${reference}: Aisha Khan, Dubai`);
  for (const part of [
    reference,
    "(Dubai time)",
    "Drop 001 (House Blend · 250g): AED 89",
    "Name: Aisha Khan",
    "Phone: +971501234567",
    "Address: 1204, Tower 2, Al Barsha, Dubai",
    "Delivery notes: Call on arrival\nGate code 12",
    "Status: Pending payment — check Ziina",
  ])
    assert.ok(
      email!.text.includes(part),
      `email is missing "${part}":\n${email!.text}`,
    );
});

test("a failed email doesn't fail the order: it is saved and logged", async (t) => {
  const logged = t.mock.method(console, "error", () => {});
  for (const broken of [
    emailFails("E_RECIPIENT_PLAN_RESTRICTED"),
    { ORDER_EMAIL_TO: undefined }, // the secret was never set
  ]) {
    const { pending, post, records } = setup(broken);
    assert.equal((await post(VALID)).status, 200);
    await Promise.all(pending);
    assert.match(String(records()[0]!.email_status), /^failed/);
  }
  assert.equal(logged.mock.callCount(), 2);
  assert.match(
    String(logged.mock.calls[0]!.arguments[1]),
    /E_RECIPIENT_PLAN_RESTRICTED/,
  );
});

test("if the order can't be saved, the email decides", async (t) => {
  t.mock.method(console, "error", () => {});
  t.mock.method(console, "log", () => {});
  const noStorage = {
    ORDERS_DB: {
      prepare: () => ({
        bind: () => ({
          run: async () => {
            throw new Error("D1 down");
          },
        }),
      }),
    },
  };
  // The order is still taken: it can't be counted against stock while the database is down.
  assert.equal((await setup(noStorage).post(VALID)).status, 200);
  const neither = { ...noStorage, ...emailFails("E_INTERNAL_SERVER_ERROR") };
  assert.equal((await setup(neither).post(VALID)).status, 502);
});

test("bad requests are turned away before anything is saved or sent", async () => {
  const { saved, emails, pending, post } = setup();

  const invalid = await post({ ...VALID, phone: "12345", area: "" });
  assert.equal(invalid.status, 422);
  assert.deepEqual(
    Object.keys(((await invalid.json()) as { errors: object }).errors).sort(),
    ["area", "phone"],
  );
  // A filled honeypot looks like success to the bot.
  assert.equal((await post({ ...VALID, website: "spam.example" })).status, 200);
  assert.equal((await post("not an object")).status, 400);
  assert.equal(
    (await post(VALID, { "content-type": "text/plain" })).status,
    415,
  );
  assert.equal((await post(VALID, { "content-length": "20000" })).status, 413);

  const limited = setup({
    ORDER_LIMIT: { limit: async () => ({ success: false }) },
  });
  assert.equal((await limited.post(VALID)).status, 429);

  await Promise.all(pending);
  assert.equal(saved.size + limited.saved.size, 0);
  assert.equal(emails.length + limited.emails.length, 0);
});

test("stock: exactly the stocked number of orders is taken, then orders are refused", async (t) => {
  t.mock.method(console, "log", () => {});
  const { quantity } = productStock;
  assert.ok(quantity > 0, "the shop is stocked");
  // All but one bag are already ordered: one more goes through, the next is refused.
  const { saved, emails, pending, post, get } = setup({}, quantity - 1);
  assert.deepEqual(await (await get("/api/stock")).json(), { available: true });

  assert.equal((await post(VALID)).status, 200);
  assert.deepEqual(await (await get("/api/stock")).json(), {
    available: false,
  });
  const refused = await post(VALID);
  assert.equal(refused.status, 409);
  assert.match(
    ((await refused.json()) as { error: string }).error,
    /out of stock/,
  );

  await Promise.all(pending);
  assert.equal(saved.size, 1);
  assert.equal(emails.length, 1, "a refused order sends no email");
});

test("/api/stock answers yes or no only, and yes when stock can't be read", async (t) => {
  t.mock.method(console, "error", () => {});
  const fresh = await setup().get("/api/stock");
  assert.equal(fresh.status, 200);
  assert.equal(fresh.headers.get("cache-control"), "no-store");
  assert.deepEqual(await fresh.json(), { available: true });

  const broken = {
    ORDERS_DB: {
      prepare: () => ({
        bind: () => ({
          first: async () => {
            throw new Error("D1 down");
          },
        }),
      }),
    },
  };
  assert.deepEqual(await (await setup(broken).get("/api/stock")).json(), {
    available: true,
  });
});

test("a Shopify build, which has no checkout page, takes no orders", async () => {
  const { saved, emails, pending, post } = setup({
    ASSETS: {
      fetch: async (request: Request) =>
        new Response(null, {
          status: new URL(request.url).pathname === "/checkout" ? 404 : 200,
        }),
    },
  });
  const res = await post(VALID);
  assert.equal(res.status, 410);
  assert.match(((await res.json()) as { error: string }).error, /closed/);
  await Promise.all(pending);
  assert.equal(saved.size + emails.length, 0);
});

test("/api/orders only takes POST; every other path still goes to the files", async () => {
  const env = { ASSETS: { fetch: async () => new Response("asset") } } as never;
  const ctx = { waitUntil() {} };
  const get = (path: string) =>
    worker.fetch(
      new Request(`https://roastedpositivity.club${path}`),
      env,
      ctx,
    );
  assert.equal((await get("/api/orders")).status, 405);
  assert.equal(await (await get("/checkout")).text(), "asset");
});
