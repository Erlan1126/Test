import { test } from "node:test";
import assert from "node:assert/strict";
import { entitlementActive, proKind } from "../lib/subscription.ts";

const now = Date.parse("2026-12-22T00:00:00Z"), later = "2027-01-01T00:00:00Z";
// Shape of RevenueCat's GET /v1/subscribers/{id}.
const answer = (sub: object | null, ent: object = {}, key = "sately_yearly") => ({ subscriber: {
  entitlements: { pro: { expires_date: later, product_identifier: "sately_yearly", ...ent } },
  subscriptions: sub ? { [key]: { period_type: "normal", store: "app_store", is_sandbox: false, ownership_type: "PURCHASED", refunded_at: null, ...sub } } : {} } });

test("only billed plans count as paid", () => {
  for (const [sub, kind] of [
    [{}, "paid"], [{ period_type: "intro" }, "paid"], [{ period_type: "prepaid", store: "play_store" }, "paid"],
    [{ period_type: "trial" }, "trial"],
    [{ is_sandbox: true }, "test"], [{ is_sandbox: true, period_type: "trial" }, "test"], [{ store: "test_store" }, "test"],
    [{ store: "promotional" }, "gift"], [{ ownership_type: "FAMILY_SHARED" }, "gift"], [{ refunded_at: "2026-12-21T00:00:00Z" }, "gift"],
    [{ period_type: "something_new" }, null], [{ period_type: undefined }, null],
  ] as const) {
    const a = answer(sub);
    assert.deepEqual(proKind(a, now), { kind, expiresAt: later }, JSON.stringify(sub));
    assert.equal(entitlementActive(a, now), true, "the kind never changes access");
  }
});

test("Google Play base plans, grants, missing details and expired plans", () => {
  const play = { product_identifier: "sately_pro", product_plan_identifier: "yearly" };
  assert.equal(proKind(answer({ store: "play_store", period_type: "trial" }, play, "sately_pro:yearly"), now).kind, "trial");
  assert.equal(proKind(answer({ store: "play_store" }, play, "sately_pro"), now).kind, "paid");
  assert.equal(proKind(answer(null, { product_identifier: "rc_promo_pro_lifetime", expires_date: null }), now).kind, "gift");
  assert.deepEqual(proKind(answer(null), now), { kind: null, expiresAt: later });
  assert.deepEqual(proKind(answer({}, { expires_date: "2026-12-01T00:00:00Z" }), now), { kind: null, expiresAt: null });
  assert.deepEqual(proKind({ subscriber: { entitlements: {} } }, now), { kind: null, expiresAt: null });
});
