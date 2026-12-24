import test from "node:test";
import assert from "node:assert/strict";
import { MAX_GOAL_DAYS, MAX_USUALS, SettingsInput } from "../lib/settings.ts";
const set = (v: unknown) => SettingsInput.safeParse({ rev: 0, set: v });
const food = (name: string, more = {}) => ({ name, protein_g: 20, fiber_g: 1, calories: 200, n: 1, last: 1000, first: 1000, fav: false, ...more });

test("what the app keeps today is accepted as it is", () => {
  const v = { schedule: { every: 7 }, measure: { w: "kg", v: "ml" }, glass: 12, reminders: { dose: true, protein: false, weigh: true, eve: false, after: false, month: false },
    reminderTimes: { dose: "09:00", eve: "19:30" }, keepRange: { low: 150, high: 156.5 }, book: { "greek yogurt": food("Greek yogurt", { was: { protein_g: 18, fiber_g: 0, calories: 150 }, off: true, at: 2000 }) } };
  assert.deepEqual(set(v).data?.set, v);
});
test("null clears a setting, and a key from a newer app is ignored", () => {
  assert.deepEqual(set({ keepRange: null, somethingNew: { a: 1 } }).data?.set, { keepRange: null });
});
test("wrong values are refused", () => {
  for (const bad of [{ schedule: { every: 0 } }, { schedule: { weekdays: [] } }, { schedule: { weekdays: [7] } }, { glass: 9 }, { measure: { w: "stone" } }, { reminderTimes: { dose: "25:00" } }, { reminderTimes: { dose: "9:00" } }, { keepRange: { low: 160, high: 150 } }])
    assert.equal(set(bad).success, false, JSON.stringify(bad));
});
test("one damaged usual never blocks the rest, and names decide the key", () => {
  const book = set({ book: { x: food("  Greek   Yogurt "), bad: { name: "No numbers" }, worse: null } }).data!.set.book!;
  assert.deepEqual(Object.keys(book), ["greek yogurt"]);
});
test("at most 60 usuals: pinned first, then the newest touched", () => {
  const many = Object.fromEntries(Array.from({ length: 80 }, (_, i) => [`f${i}`, food(`f${i}`, { last: i, fav: i === 0, ...(i === 1 ? { at: 9999 } : {}) })]));
  const book = set({ book: many }).data!.set.book!;
  assert.equal(Object.keys(book).length, MAX_USUALS);
  assert.ok(book.f0 && book.f1 && book.f79 && !book.f2);
});
test("milestone dates and goal days: damaged entries are dropped, days come back once and in order", () => {
  const got = set({ earned: { "first-meal": "2026-11-02", "week-streak": "2026-02-30", "Bad Id": "2026-11-02", "10-days": 5 },
    goalDays: ["2026-12-02", "2026-12-01", "2026-12-02", "yesterday", null, "2026-13-01"] }).data!.set;
  assert.deepEqual(got, { earned: { "first-meal": "2026-11-02" }, goalDays: ["2026-12-01", "2026-12-02"] });
  assert.deepEqual(set({ earned: null, goalDays: [] }).data?.set, { earned: null, goalDays: [] });
  for (const bad of [{ goalDays: "2026-12-01" }, { earned: ["2026-12-01"] }]) assert.equal(set(bad).success, false, JSON.stringify(bad));
});
test("the newest goal days are kept when there are more than fit", () => {
  const days = Array.from({ length: MAX_GOAL_DAYS + 5 }, (_, i) => new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10));
  assert.deepEqual(set({ goalDays: days }).data!.set.goalDays, days.slice(5));
});
