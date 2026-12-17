// The private orders page: the Cloudflare Access token check (worker/access.ts) and the two routes in worker.ts.
import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { productStock } from "../shared/utils/product.ts";
import worker from "../worker.ts";

const TEAM = "rpc-test.cloudflareaccess.com";
const AUD = "aud-of-the-orders-app";
const PAGE = "/orders-abc123def456";
const ROWS = [
  {
    reference: "RPC-NEWER",
    placed_at: "2026-12-15T09:00:00.000Z",
    name: "Aisha Khan",
  },
  {
    reference: "RPC-OLDER",
    placed_at: "2026-12-14T09:00:00.000Z",
    name: "Omar Said",
  },
];

// Access's signing key for the tests, and a second key that Access never published.
const access = await generateKeyPair("RS256");
const stranger = await generateKeyPair("RS256");
const publicKeys = {
  keys: [{ ...(await exportJWK(access.publicKey)), kid: "k1", alg: "RS256" }],
};

const token = (
  claims: Record<string, unknown> = {},
  key = access.privateKey,
  expires: string | number = "1h",
) =>
  new SignJWT({ email: "owner@example.com", ...claims })
    .setProtectedHeader({ alg: "RS256", kid: "k1" })
    .setIssuer(String(claims.iss ?? `https://${TEAM}`))
    .setAudience((claims.aud as string[] | undefined) ?? [AUD])
    .setIssuedAt()
    .setExpirationTime(expires)
    .sign(key);

// Serves Access's public keys in place of https://<team>/cdn-cgi/access/certs, and counts the SQL that runs.
function setup(t: TestContext, overrides: object = {}) {
  t.mock.method(globalThis, "fetch", async (input: unknown) => {
    assert.equal(String(input), `https://${TEAM}/cdn-cgi/access/certs`);
    return Response.json(publicKeys);
  });
  const queries: string[] = [];
  const env = {
    ASSETS: { fetch: async () => new Response("asset", { status: 404 }) },
    ORDERS_DB: {
      prepare: (sql: string) => {
        queries.push(sql);
        return {
          all: async () => ({ results: ROWS }),
          // The stock count: three orders taken from the current stock.
          bind: () => ({ first: async () => ({ taken: 3 }) }),
        };
      },
    },
    ORDERS_PAGE_PATH: PAGE.slice(1),
    ACCESS_TEAM_DOMAIN: TEAM,
    ACCESS_AUD: AUD,
    ...overrides,
  };
  const get = (path: string, jwt?: string, method = "GET") =>
    worker.fetch(
      new Request(`https://roastedpositivity.club${path}`, {
        method,
        headers: jwt ? { "cf-access-jwt-assertion": jwt } : {},
      }),
      env as never,
      { waitUntil() {} },
    );
  return { get, queries };
}

test("with a valid Access token, the page and its data are served, newest order first", async (t) => {
  const { get, queries } = setup(t);
  const jwt = await token();

  const page = await get(PAGE, jwt);
  assert.equal(page.status, 200);
  assert.match(page.headers.get("content-type")!, /^text\/html/);
  const html = await page.text();
  assert.match(html, /<meta name="robots" content="noindex, nofollow"/);
  assert.ok(!html.includes("Aisha"), "the page itself carries no order data");

  const data = await get(`${PAGE}/orders.json`, jwt);
  assert.equal(data.status, 200);
  // The data comes with how much of the current stock is left (three orders taken in this test).
  const { quantity } = productStock;
  assert.deepEqual(await data.json(), {
    orders: ROWS,
    stock: { quantity, left: Math.max(0, quantity - 3) },
  });
  assert.ok(
    queries.some((sql) => /FROM orders ORDER BY placed_at DESC/.test(sql)),
  );

  for (const res of [page, data]) {
    assert.equal(res.headers.get("x-robots-tag"), "noindex, nofollow");
    assert.equal(res.headers.get("cache-control"), "no-store");
  }
});

test("without a valid Access token, both routes answer 403 and never touch the orders", async (t) => {
  const { get, queries } = setup(t);
  const bad: [string, string | undefined][] = [
    ["no token", undefined],
    ["not a token", "not.a.jwt"],
    ["signed by someone else", await token({}, stranger.privateKey)],
    ["for another application", await token({ aud: ["some-other-app"] })],
    [
      "from another team",
      await token({ iss: "https://evil.cloudflareaccess.com" }),
    ],
    [
      "expired",
      await token({}, access.privateKey, Math.floor(Date.now() / 1000) - 60),
    ],
    // A real token whose payload was swapped after signing.
    [
      "tampered",
      (await token()).replace(
        /\.[^.]+\./,
        `.${btoa(JSON.stringify({ aud: [AUD], iss: `https://${TEAM}`, exp: 9999999999 })).replace(/=+$/, "")}.`,
      ),
    ],
    // Unsigned: the "none" algorithm.
    [
      "unsigned",
      `${btoa(JSON.stringify({ alg: "none" }))}.${btoa(JSON.stringify({ aud: [AUD], iss: `https://${TEAM}`, exp: 9999999999 }))}.`,
    ],
  ];
  for (const [what, jwt] of bad)
    for (const path of [PAGE, `${PAGE}/orders.json`]) {
      const res = await get(path, jwt);
      assert.equal(res.status, 403, `${what}: ${path}`);
      assert.equal(await res.text(), "Forbidden", what);
      assert.equal(res.headers.get("x-robots-tag"), "noindex, nofollow", what);
    }
  assert.equal(queries.length, 0);
});

test("until Access is configured, even a well-formed token gets nothing", async (t) => {
  const jwt = await token();
  for (const missing of [
    { ACCESS_AUD: undefined },
    { ACCESS_TEAM_DOMAIN: "" },
  ]) {
    const { get, queries } = setup(t, missing);
    assert.equal((await get(`${PAGE}/orders.json`, jwt)).status, 403);
    assert.equal(queries.length, 0);
  }
});

test("the page only exists at its secret path, and only for GET", async (t) => {
  const { get } = setup(t);
  const jwt = await token();
  // Any other path, a near miss included, is an ordinary 404 from the static files.
  for (const path of [
    "/orders",
    "/orders-abc123def45",
    `${PAGE}x`,
    `${PAGE}/other.json`,
  ])
    assert.equal(await (await get(path, jwt)).text(), "asset", path);
  assert.equal((await get(PAGE, jwt, "POST")).status, 405);

  // No secret, or one short enough to guess: the page doesn't exist at all.
  for (const path of [undefined, "orders-short", "orders"]) {
    const unset = setup(t, { ORDERS_PAGE_PATH: path });
    assert.equal(await (await unset.get(`/${path}`, jwt)).text(), "asset");
  }
});
