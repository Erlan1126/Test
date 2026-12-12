import { test } from "node:test";
import assert from "node:assert/strict";
import { dayTotals, worstSymptoms, progress, daysBetween, LogInput, Day } from "../lib/nutrition.ts";
import { entitlementActive } from "../lib/subscription.ts";

test("day totals add meals and water, keep worst symptom", () => {
  const t = dayTotals(
    [{ protein_g: 30.5, fiber_g: 4, calories: 400 }, { protein_g: 20, fiber_g: 6.2, calories: 250 }],
    [{ kind: "water", label: "", amount: 8 }, { kind: "water", label: "", amount: 16 }, { kind: "symptom", label: "nausea", amount: 1 }, { kind: "symptom", label: "nausea", amount: 3 }, { kind: "shot", label: "2.5 mg", amount: 0 }],
  );
  assert.deepEqual(t, { protein_g: 50.5, fiber_g: 10.2, calories: 650, water_oz: 24, shot: true, strength: 0, weight: null, symptoms: { nausea: 3 } });
});

test("numeric strings from Postgres still add up", () => {
  assert.equal(dayTotals([{ protein_g: "12.5" as unknown as number, fiber_g: 0, calories: 0 }], []).protein_g, 12.5);
});

test("progress is capped between 0 and 1", () => {
  assert.equal(progress(50, 100), 0.5);
  assert.equal(progress(150, 100), 1);
  assert.equal(progress(10, 0), 0);
  assert.deepEqual(worstSymptoms([]), {});
});

test("days between is inclusive and crosses months", () => {
  assert.deepEqual(daysBetween("2026-12-30", "2027-01-02"), ["2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02"]);
});

test("log input validation", () => {
  assert.ok(LogInput.safeParse({ kind: "water", day: "2026-12-11", amount: 8 }).success);
  assert.ok(!LogInput.safeParse({ kind: "water", day: "2026-12-11", amount: 500 }).success);
  assert.ok(LogInput.safeParse({ kind: "symptom", day: "2026-12-11", amount: 2, label: "nausea" }).success);
  assert.ok(!LogInput.safeParse({ kind: "symptom", day: "2026-12-11", amount: 2, label: "dose advice" }).success);
  assert.ok(!Day.safeParse("2026-13-45").success);
});

test("RevenueCat entitlement check", () => {
  const now = Date.parse("2026-12-11T00:00:00Z");
  const sub = (exp: string | null) => ({ subscriber: { entitlements: { pro: { expires_date: exp } } } });
  assert.ok(entitlementActive(sub("2026-12-20T00:00:00Z"), now));
  assert.ok(!entitlementActive(sub("2026-12-01T00:00:00Z"), now));
  assert.ok(entitlementActive(sub(null), now));
  assert.ok(!entitlementActive({ subscriber: { entitlements: {} } }, now));
});

test("weight and strength logs", () => {
  assert.equal(LogInput.safeParse({ kind: "weight", day: "2026-12-11", amount: 182.4 }).success, true);
  assert.equal(LogInput.safeParse({ kind: "weight", day: "2026-12-11", amount: 20 }).success, false);
  const s = LogInput.parse({ kind: "strength", day: "2026-12-11" });
  assert.equal(s.amount, 30);
  const t = dayTotals([], [{ kind: "weight", label: "", amount: 190 }, { kind: "weight", label: "", amount: 189.5 }, { kind: "strength", label: "", amount: 30 }]);
  assert.equal(t.weight, 189.5);
  assert.equal(t.strength, 1);
  assert.equal(dayTotals([], []).weight, null);
});
