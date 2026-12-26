import { test } from "node:test";
import assert from "node:assert/strict";
import { entitlementActive, proKind, storeHistory } from "../lib/subscription.ts";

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

test("store history: real purchases only, trial and payment kept apart, the longest plan says if it was cancelled", () => {
  const h = (subs: Record<string, object>) => storeHistory({ subscriber: { subscriptions: subs } });
  const base = { store: "app_store", is_sandbox: false, ownership_type: "PURCHASED", unsubscribe_detected_at: null, refunded_at: null };
  const trial = { ...base, period_type: "trial", purchase_date: "2026-12-01T00:00:00Z", expires_date: "2026-12-08T00:00:00Z" };
  const paid = { ...base, period_type: "normal", purchase_date: "2026-12-08T00:00:00Z", expires_date: "2027-12-08T00:00:00Z" };
  assert.deepEqual(h({ y: trial }), { trialAt: trial.purchase_date, paidAt: null, canceledAt: null, refundedAt: null, endsAt: trial.expires_date });
  assert.deepEqual(h({ y: paid }), { trialAt: null, paidAt: paid.purchase_date, canceledAt: null, refundedAt: null, endsAt: paid.expires_date });
  // Monthly cancelled because they moved to yearly: not a cancellation. A refund on either plan counts.
  const monthly = { ...base, period_type: "normal", purchase_date: "2026-11-08T00:00:00Z", expires_date: "2026-12-08T00:00:00Z",
    unsubscribe_detected_at: "2026-12-07T00:00:00Z", refunded_at: "2026-12-09T00:00:00Z" };
  assert.deepEqual(h({ y: paid, m: monthly }), { trialAt: null, paidAt: monthly.purchase_date, canceledAt: null, refundedAt: monthly.refunded_at, endsAt: paid.expires_date });
  for (const no of [{ is_sandbox: true }, { store: "promotional" }, { store: "test_store" }, { ownership_type: "FAMILY_SHARED" }]) assert.equal(h({ y: { ...paid, ...no } }), null, JSON.stringify(no));
  assert.equal(h({}), null);
  assert.equal(storeHistory({}), null);
  assert.equal(h({ y: null as unknown as object }), null, "an empty plan entry is skipped");
  assert.equal(h({ x: null as unknown as object, y: paid })?.paidAt, paid.purchase_date);
});
