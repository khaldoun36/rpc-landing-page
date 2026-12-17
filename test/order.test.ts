// The checkout form rules (shared/utils/order.ts) and the order route in worker.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizeUaeMobile, validateOrder } from "../shared/utils/order.ts";
import { localProduct } from "../shared/utils/product.ts";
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

// A stand-in for the Worker's bindings: `saved` is the orders table (by reference, as the upsert leaves it),
// `emails` what was handed to the email binding, `pending` what was handed to waitUntil.
type Email = {
  to: string;
  from: { email: string };
  subject: string;
  text: string;
};
function setup(overrides: object = {}) {
  // In stock for every test, whatever the shop's real setting is today.
  localProduct.availableForSale = true;
  const saved = new Map<string, Record<string, unknown>>();
  const emails: Email[] = [];
  const pending: Promise<unknown>[] = [];
  const env = {
    ASSETS: { fetch: async () => new Response("asset") },
    ORDERS_DB: {
      prepare: (sql: string) => ({
        bind: (...values: unknown[]) => ({
          run: async () => {
            const columns = /\(([^)]+)\)/.exec(sql)![1]!.split(", ");
            assert.equal(values.length, columns.length, sql);
            const row = Object.fromEntries(
              columns.map((c, i) => [c, values[i]]),
            );
            // The upsert only ever changes email_status on a row that exists.
            const old = saved.get(String(row.reference));
            saved.set(
              String(row.reference),
              old ? { ...old, email_status: row.email_status } : row,
            );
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
  const records = () => [...saved.values()];
  return { saved, emails, pending, post, records };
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

test("out of stock: orders are refused and nothing is saved or sent", async () => {
  const { saved, emails, pending, post } = setup();
  localProduct.availableForSale = false;

  const res = await post(VALID);
  assert.equal(res.status, 409);
  assert.match(((await res.json()) as { error: string }).error, /out of stock/);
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
