import { test } from "node:test";
import assert from "node:assert/strict";
import { coachPlan, daysSince, saneMeal } from "../lib/plan.ts";
import { safeText, screen } from "../lib/safety.ts";
import { mondayOf, PrefsInput } from "../lib/coach.ts";

test("days since last shot", () => {
  assert.equal(daysSince("2026-12-10", "2026-12-12"), 2);
  assert.equal(daysSince(null, "2026-12-12"), null);
  assert.equal(daysSince("2026-12-13", "2026-12-12"), null);
});

test("shot-aware plan: gentle beats post-shot beats steady", () => {
  assert.equal(coachPlan({ daysSinceShot: 1, symptoms: {} }).phase, "post_shot");
  assert.equal(coachPlan({ daysSinceShot: 1, symptoms: {}, pill: true }).phase, "steady");
  assert.equal(coachPlan({ daysSinceShot: 5, symptoms: {} }).phase, "steady");
  assert.equal(coachPlan({ daysSinceShot: null, symptoms: {} }).phase, "steady");
  const g = coachPlan({ daysSinceShot: 5, symptoms: { nausea: 1 } });
  assert.equal(g.phase, "gentle");
  assert.ok(g.max_protein_per_meal < coachPlan({ daysSinceShot: 5, symptoms: {} }).max_protein_per_meal);
  assert.equal(coachPlan({ daysSinceShot: 5, symptoms: { headache: 2 } }).phase, "steady");
});

test("AI sanity limits: meal numbers are clamped and consistent", () => {
  const m = saneMeal({ calories: 100, protein_g: 900, fiber_g: -3, protein_low: 500, protein_high: 10 });
  assert.ok(m.protein_g === 300 && m.fiber_g === 0);
  assert.ok(m.protein_low <= m.protein_g && m.protein_g <= m.protein_high);
  assert.ok(m.calories >= m.protein_g * 4);
  const ok = saneMeal({ calories: 520, protein_g: 42, fiber_g: 8, protein_low: 35, protein_high: 50 });
  assert.deepEqual([ok.calories, ok.protein_g, ok.fiber_g, ok.protein_low, ok.protein_high], [520, 42, 8, 35, 50]);
});

test("safety screen drops dose advice, shame and emoji", () => {
  assert.ok(safeText("Try a small bowl of Greek yogurt with berries."));
  assert.ok(!safeText("You could increase your dose to 1 mg next week."));
  assert.ok(!safeText("Great job! 🎉"));
  assert.equal(screen("Skip your shot this week.", "fallback"), "fallback");
  assert.equal(screen("Sip water through the day.", "x"), "Sip water through the day.");
});

test("coach memory input is bounded", () => {
  assert.ok(PrefsInput.safeParse({ likes: ["eggs"], avoid: ["pork"], notes: "Night shifts" }).success);
  assert.ok(!PrefsInput.safeParse({ likes: Array(13).fill("x") }).success);
  assert.ok(!PrefsInput.safeParse({ notes: "x".repeat(301) }).success);
  assert.ok(!PrefsInput.safeParse({ avoid: ["y".repeat(41)] }).success);
});

test("week starts on Monday (UTC)", () => {
  assert.equal(mondayOf(new Date("2026-12-14T10:00:00Z")), "2026-12-14");
  assert.equal(mondayOf(new Date("2026-12-12T10:00:00Z")), "2026-12-07");
  assert.equal(mondayOf(new Date("2026-12-20T23:00:00Z")), "2026-12-14");
});
