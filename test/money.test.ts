// Money maths the cart depends on. Run with `pnpm test` (Node's built-in runner, no dependencies).
import assert from "node:assert/strict";
import { test } from "node:test";
import { toFils } from "../app/utils/shopify.ts";
import { splitVat } from "../app/utils/vat.ts";

test("toFils turns Shopify amounts into whole fils", () => {
  assert.equal(toFils("99.0"), 9900);
  assert.equal(toFils("75.50"), 7550);
  assert.equal(toFils("0"), 0);
  // These multiply to 1998.9999999999998 and 114.99999999999999 in floating point; they must still round up.
  assert.equal(toFils("19.99"), 1999);
  assert.equal(toFils("1.15"), 115);
});

test("splitVat takes the 5% VAT out of a VAT-inclusive total", () => {
  assert.deepEqual(splitVat(9900), { net: 9429, vat: 471 }); // AED 99 = 94.29 + 4.71
  assert.deepEqual(splitVat(11400), { net: 10857, vat: 543 }); // one bag plus AED 15 shipping
  assert.deepEqual(splitVat(0), { net: 0, vat: 0 });
});

test("splitVat's parts always add back up to the total", () => {
  for (let gross = 0; gross <= 50000; gross += 7) {
    const { net, vat } = splitVat(gross);
    assert.equal(net + vat, gross);
    assert.ok(Number.isInteger(vat) && vat >= 0);
  }
});
