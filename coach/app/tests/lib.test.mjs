import { test } from "node:test";
import assert from "node:assert/strict";
import { esc, addDays, dayLabel, nextLevel, doctorSummary, ring, localDay } from "../www/lib.js";

test("escapes html", () => assert.equal(esc(`<img src=x onerror="a">&'`), "&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;"));
test("adds days across months and years", () => {
  assert.equal(addDays("2026-12-31", 1), "2027-01-01");
  assert.equal(addDays("2027-03-01", -1), "2027-02-28");
});
test("day labels", () => {
  assert.equal(dayLabel("2026-12-11", "2026-12-11"), "Today");
  assert.equal(dayLabel("2026-12-10", "2026-12-11"), "Yesterday");
  assert.match(dayLabel("2026-12-01", "2026-12-11"), /Dec 1/);
  assert.match(localDay(), /^\d{4}-\d{2}-\d{2}$/);
});
test("symptom tap cycles 0-3", () => assert.deepEqual([0, 1, 2, 3].map(nextLevel), [1, 2, 3, 0]));
test("ring caps at full", () => assert.ok(ring(500, 100, "#000", "g").includes("251.3 251.3")));
test("doctor summary", () => {
  const d = (day, p, extra = {}) => ({ day, protein_g: p, fiber_g: 10, water_oz: 40, shot: false, shots: [], symptoms: {}, ...extra });
  const s = doctorSummary([d("2026-12-09", 0, { water_oz: 0, fiber_g: 0 }), d("2026-12-10", 80, { shot: true, shots: ["5 mg"], symptoms: { nausea: 2 } }), d("2026-12-11", 100, { symptoms: { nausea: 1 } })], { protein: 90, fiber: 25, water: 64 }, "Zepbound");
  assert.match(s, /2 days logged/);
  assert.match(s, /Average protein 90 g\/day/);
  assert.match(s, /2026-12-10 \(5 mg\)/);
  assert.match(s, /nausea on 2 days \(worst: moderate\)/);
  assert.equal(doctorSummary([d("2026-12-09", 0, { water_oz: 0 })], { protein: 90, fiber: 25, water: 64 }, ""), "No days logged in this period yet.");
});
