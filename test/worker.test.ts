// The canonical-host redirect in worker.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { canonicalRedirect } from "../worker.ts";

const CANONICAL = "https://roastedpositivity.club";
const OTHERS = [
  "www.roastedpositivity.club",
  "roastedpositivityclub.com",
  "www.roastedpositivityclub.com",
];

test("the other hostnames redirect to the canonical one, keeping path and query", () => {
  for (const host of OTHERS) {
    const res = canonicalRedirect(
      new Request(`http://${host}/stories/a?utm=1&x=y`),
    );
    assert.equal(res?.status, 301, host);
    assert.equal(
      res?.headers.get("location"),
      `${CANONICAL}/stories/a?utm=1&x=y`,
    );
  }
  const root = canonicalRedirect(
    new Request("https://roastedpositivityclub.com:8443"),
  );
  assert.equal(root?.headers.get("location"), `${CANONICAL}/`);
});

test("GET and HEAD get a 301, other methods a 308", () => {
  const status = (method: string) =>
    canonicalRedirect(
      new Request("https://www.roastedpositivity.club/x", { method }),
    )?.status;
  assert.equal(status("GET"), 301);
  assert.equal(status("HEAD"), 301);
  assert.equal(status("POST"), 308);
  assert.equal(status("DELETE"), 308);
});

test("the canonical host, localhost, workers.dev and preview URLs are left alone", () => {
  for (const url of [
    `${CANONICAL}/stories?x=1`,
    "http://roastedpositivity.club/",
    "http://localhost:8787/",
    "http://127.0.0.1:8787/stories",
    "https://rpc-storefront.example.workers.dev/",
    "https://abc123-rpc-storefront.example.workers.dev/",
    "https://shop.roastedpositivity.club/",
    "https://shop.roastedpositivityclub.com/",
  ])
    assert.equal(canonicalRedirect(new Request(url)), undefined, url);
});
