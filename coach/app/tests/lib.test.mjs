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
  assert.match(s, /2 days with entries/);
  assert.match(s, /Protein 90 g\/day .*over the 2 days with food logged/);
  assert.match(s, /2026-12-10 \(5 mg\)/);
  assert.match(s, /nausea on 2 days \(worst: moderate\)/);
  // A strength-only day is still a logged day (Codex audit 13).
  assert.match(doctorSummary([d("2026-12-09", 0, { water_oz: 0, fiber_g: 0, strength: 1 })], { protein: 90, fiber: 25, water: 64 }, ""), /Strength training on 1 day/);
  assert.equal(doctorSummary([d("2026-12-09", 0, { water_oz: 0, fiber_g: 0 })], { protein: 90, fiber: 25, water: 64 }, ""), "No days logged in this period yet.");
});

import { parseShot, shotLabel, nextSite, shotWeek, statusLine, weekSummary } from "../www/lib.js";
test("shot labels round-trip", () => {
  assert.deepEqual(parseShot("5 mg · Right belly"), { dose: "5 mg", site: "Right belly" });
  assert.deepEqual(parseShot("5 mg"), { dose: "5 mg", site: "" });
  assert.deepEqual(parseShot("Left arm"), { dose: "", site: "Left arm" });
  assert.equal(shotLabel("5 mg", "Left thigh"), "5 mg · Left thigh");
  assert.equal(shotLabel("", "Left thigh"), "Left thigh");
});
test("site rotation", () => {
  assert.equal(nextSite([]), "Left belly");
  assert.equal(nextSite([{ label: "5 mg · Left belly" }]), "Right belly");
  assert.equal(nextSite([{ label: "5 mg" }, { label: "Right arm" }]), "Left belly");
});
test("shot week", () => {
  const w = shotWeek("2026-12-08", "2026-12-11");
  assert.equal(w.dayOfWeek, 4); assert.equal(w.due, false);
  assert.equal(w.days[0].shot, true); assert.equal(w.days[3].today, true); assert.equal(w.days[0].letter, "T");
  const late = shotWeek("2026-12-01", "2026-12-11");
  assert.equal(late.due, true); assert.equal(late.days[0].today, true); assert.equal(late.since, 10);
  assert.equal(shotWeek(null, "2026-12-11").since, null);
});
test("status line is plain and picks the first match", () => {
  assert.equal(statusLine({ proteinLeft: 0, mealsCount: 3 }), "Goal reached. Nice work today.");
  assert.match(statusLine({ queasy: true, proteinLeft: 40, mealsCount: 1 }), /cool, high-protein bites/);
  assert.equal(statusLine({ week: { due: true, dueToday: true }, proteinLeft: 40 }), "Shot day. Log it when it's done.");
  assert.doesNotMatch(statusLine({ week: shotWeek(null, "2026-12-11"), proteinLeft: 40 }), /shot day/i, "no shot known: never called shot day");
  assert.equal(statusLine({ isToday: false, dayName: "Tuesday" }), "", "a past day says its result under its title");
  assert.equal(statusLine({ proteinLeft: 58, perMeal: 30, mealsCount: 1, hour: 15 }), "58 g to go. Aim for about 30 g at your next meal.");
  assert.equal(statusLine({ proteinLeft: 100, perMeal: 25, mealsCount: 0, hour: 8 }), "Start with protein at breakfast, about 25 g.");
});
test("week summary only from real data, no greeting", () => {
  const d = (p, extra = {}) => ({ protein_g: p, fiber_g: 20, water_oz: 64, shot: false, symptoms: {}, ...extra });
  assert.equal(weekSummary([d(0, { water_oz: 0, fiber_g: 0 })], { protein: 100, fiber: 25, water: 64 }), null);
  const l = weekSummary([d(100), d(110), d(50, { symptoms: { nausea: 1 } }), d(100, { strength: 1 }), d(100), d(105), d(90)], { protein: 100, fiber: 25, water: 64 });
  assert.equal(l.lines[0], "Protein goal on 5 of 7 days"); assert.match(l.lines.join(" "), /1 strength session/); assert.match(l.lines.join(" "), /Side effects on 1 day\./);
  assert.equal(l.greeting, undefined);
});

import { normSchedule, nextDueDay, scheduleLabel } from "../www/lib.js";
test("dose schedules: every N days and chosen weekdays", () => {
  assert.deepEqual(normSchedule(undefined), { every: 7 });
  assert.deepEqual(normSchedule({ every: 0 }), { every: 7 });
  assert.deepEqual(normSchedule({ weekdays: [4, 1, 1, 9] }), { weekdays: [1, 4] });
  assert.equal(nextDueDay("2026-12-08", { every: 10 }), "2026-12-18");
  assert.equal(nextDueDay(null, { every: 10 }, "2026-12-11"), "2026-12-11");
  // 2026-12-07 is a Monday: Mon/Thu schedule -> Thursday the 10th, then Monday the 14th.
  assert.equal(nextDueDay("2026-12-07", { weekdays: [1, 4] }), "2026-12-10");
  assert.equal(nextDueDay("2026-12-10", { weekdays: [1, 4] }), "2026-12-14");
  assert.equal(scheduleLabel({ weekdays: [1, 4] }), "Mon and Thu");
  assert.equal(scheduleLabel({}), "Weekly");
  assert.equal(scheduleLabel({ every: 10 }), "Every 10 days");
  const twice = shotWeek("2026-12-07", "2026-12-09", { weekdays: [1, 4] });
  assert.equal(twice.due, false); assert.equal(twice.nextDue, "2026-12-10");
  assert.equal(twice.days.find((d) => d.next).day, "2026-12-10");
  assert.equal(shotWeek("2026-12-07", "2026-12-10", { weekdays: [1, 4] }).due, true);
  const ten = shotWeek("2026-12-01", "2026-12-09", { every: 10 });
  assert.equal(ten.due, false); assert.equal(ten.dayOfWeek, 9); assert.equal(ten.days[0].day, "2026-12-09");
  assert.equal(shotWeek("2026-12-01", "2026-12-11", { every: 10 }).due, true);
});

import { focusFor, checkinDue, gentleFirst, EASY_PROTEIN } from "../www/lib.js";
test("Today's focus: first matching rule, checklist skips", () => {
  assert.equal(focusFor({ shotDue: true, gentle: true }).key, "shot");
  assert.equal(focusFor({ shotDue: true, shotLogged: true, gentle: true }).act, "easy");
  assert.match(focusFor({ pillWaitMin: 24, goal: 110 }).text, /^24 min/);
  assert.equal(focusFor({ pillWaitMin: 18, gentle: true, goal: 110 }).key, "pill"); // Codex #1: the wait wins over gentle food advice
  assert.match(focusFor({ roughDay: true, roughDays: [2, 3], goal: 110 }).text, /^Days 2 and 3 after/);
  assert.equal(focusFor({ goal: 110, protein: 22, mealsCount: 1, hour: 15 }).text, "You're at 22 of 110 g. A shake or yogurt gets you 20 to 30 g fast.");
  assert.equal(focusFor({ goal: 110, mealsCount: 0, perMeal: 30 }).key, "first");
  assert.equal(focusFor({ goal: 110, mealsCount: 0, skip: ["first"], weekday: 2 }).key, "left");
  assert.equal(focusFor({ goal: 110, protein: 60, mealsCount: 2, strengthWeek: 0, weekday: 4 }).act, "strength");
  assert.equal(focusFor({ goal: 110, protein: 60, mealsCount: 2, strengthWeek: 1, weekday: 4, perMeal: 30 }).text, "50 g to go. Aim for about 30 g at your next meal.");
  assert.equal(focusFor({ goal: 110, protein: 120, mealsCount: 3, strengthWeek: 2 }).key, "done");
  assert.equal(focusFor({ isToday: false }), null);
  assert.equal(checkinDue({ dayOfWeek: 1 }), false); assert.equal(checkinDue({ dayOfWeek: 3 }), true); assert.equal(checkinDue({ dayOfWeek: 5 }), false);
  assert.equal(checkinDue({ pill: true, pillDays: 20 }), false); assert.equal(checkinDue({ pill: true, pillDays: 20, gentleBefore: true }), true);
  assert.deepEqual(gentleFirst(EASY_PROTEIN).slice(0, 5).map((f) => f.name), ["Protein shake", "Greek yogurt cup", "Cottage cheese, ½ cup", "Bone broth, 1 cup", "2 boiled eggs"]);
});

test("doctor summary averages fiber over every food day, real zeros included (Codex #5)", async () => {
  const { doctorSummary } = await import("../www/lib.js");
  const days = [
    { day: "2026-12-01", protein_g: 50, fiber_g: 10 },
    { day: "2026-12-02", protein_g: 50, fiber_g: 0 },
    { day: "2026-12-03" },
  ];
  const s = doctorSummary(days, { protein: 100, fiber: 25, water: 64 }, "");
  assert.match(s, /Protein 50 g\/day/);
  assert.match(s, /fiber 5 g\/day/);
  assert.match(s, /over the 2 days with food logged/);
});

test("widget snapshot: shot, pill, stopped, rounding", async () => {
  const { widgetSnapshot } = await import("../www/lib.js");
  const s = widgetSnapshot({ day: "2026-12-12", protein: 52.4, goal: 110, lastDoseDay: "2026-12-08", nextDoseDay: "2026-12-15", gentle: true, now: 1 });
  assert.deepEqual(s, { v: 1, day: "2026-12-12", proteinG: 52, proteinGoalG: 110, doseKind: "shot", lastDoseDay: "2026-12-08", nextDoseDay: "2026-12-15", doseLoggedToday: false, gentle: true, updatedAt: 1 });
  const p = widgetSnapshot({ day: "2026-12-12", protein: 10, goal: 90, pill: true, lastDoseDay: "2026-12-12", nextDoseDay: "2026-12-13", doseLoggedToday: true });
  assert.equal(p.doseKind, "pill"); assert.equal(p.nextDoseDay, null); assert.equal(p.doseLoggedToday, true);
  // Someone who never logged a shot is never told that one is due (GitHub's pretend iPhone showed "Shot today", Dec 25).
  const n = widgetSnapshot({ day: "2026-12-12", protein: 30, goal: 110, nextDoseDay: "2026-12-12" });
  assert.equal(n.doseKind, "none"); assert.equal(n.nextDoseDay, null); assert.equal(n.proteinG, 30);
  // Nor someone whose due day has passed; on the day itself it still says so.
  const late = widgetSnapshot({ day: "2026-12-12", goal: 110, lastDoseDay: "2026-12-01", nextDoseDay: "2026-12-08" });
  assert.equal(late.doseKind, "none"); assert.equal(late.nextDoseDay, null);
  assert.equal(widgetSnapshot({ day: "2026-12-12", goal: 110, lastDoseDay: "2026-12-05", nextDoseDay: "2026-12-12" }).doseKind, "shot");
  // The same rule for Today's focus card ("It's shot day").
  assert.equal(shotWeek(null, "2026-12-12").dueToday, false);
  assert.equal(shotWeek("2026-12-01", "2026-12-12").dueToday, false);
  assert.equal(shotWeek("2026-12-05", "2026-12-12").dueToday, true);
  assert.equal(shotWeek("2026-12-12", "2026-12-12").dueToday, false);
  const x = widgetSnapshot({ day: "2026-12-12", protein: -3, goal: 90, stopped: true, lastDoseDay: "2026-12-01", doseLoggedToday: true });
  assert.equal(x.doseKind, "none"); assert.equal(x.proteinG, 0); assert.equal(x.lastDoseDay, null); assert.equal(x.doseLoggedToday, false);
  assert.ok(!JSON.stringify(p).match(/zepbound|ozempic|wegovy|mounjaro|rybelsus/i));
});

test("skyBand: welcome band greeting, sun and line (spec 12)", async () => {
  const { skyBand } = await import("../www/lib.js");
  const at = (h, m = 0) => new Date(2026, 11, 13, h, m);
  assert.equal(skyBand({ now: at(6), name: " Maria  Lopez" }).greet, "Good morning, Maria");
  assert.equal(skyBand({ now: at(12) }).tod, "day");
  assert.equal(skyBand({ now: at(18) }).greet, "Good evening");
  const n = skyBand({ now: at(23) });
  assert.deepEqual([n.tod, n.sunX, n.sunY], ["night", 80, 28]);
  const noon = skyBand({ now: at(13) });
  assert.ok(noon.sunY < 10 && noon.sunX === 50);
  assert.equal(skyBand({ now: at(9), name: "A", lastOpen: at(9).getTime() - 21 * 3600e3 }).greet, "Welcome back, A");
  assert.equal(skyBand({ now: at(9), weekDay: 4, protein: 48, goal: 110, anyLogged: true }).line, '<b>62 g</b> protein to go<span class="ctx">Day 4 of your shot week</span>');
  assert.equal(skyBand({ now: at(9), pill: true, medication: "Foundayo", pillDay: 3, protein: 120, goal: 110, anyLogged: true }).line, '<span class="goal-line"><svg class="goal-mark" viewBox="0 0 16 16" aria-hidden="true"><path d="M3 8.5l3.2 3.2L13 4.8"/></svg>Protein goal reached.</span>');
  assert.equal(skyBand({ now: at(9), protein: 80.4, goal: 110, anyLogged: true }).line, "<b>30 g</b> protein to go");
  assert.equal(skyBand({ now: at(9), goal: 110 }).line, '<b>110 g</b> protein to go<span class="ctx">Your first week</span>');
  assert.equal(skyBand({ now: at(9), gentle: true, weekDay: 2, protein: 10, goal: 110 }).line, "<b>100 g</b> protein to go");
  assert.equal(skyBand({ now: at(9), name: "x".repeat(30) }).greet.length, "Good morning, ".length + 30, "a long first name is never cut");
  // Big update: a past day keeps the sky of right now, with that day's result and no greeting.
  const past = (o) => skyBand({ now: at(23), isToday: false, ...o });
  assert.deepEqual([past({}).tod, past({}).greet, past({}).line], ["night", "", ""]);
  assert.match(past({ protein: 110, goal: 110, weekDay: 3 }).line, /Protein goal reached/);
  assert.equal(past({ protein: 20, goal: 110, weekDay: 3 }).line, "Day 3 of your shot week");
  assert.equal(past({ protein: 20, goal: 110, weekDay: 3, pill: true }).line, "");
  assert.ok(!/lb|kg/.test(JSON.stringify(skyBand({ now: at(9), weekDay: 1 }))));
});

test("6.6 honest logging: portions, big-meal check, sources, chat history", async () => {
  const L = await import("../www/lib.js");
  const y = L.EASY_PROTEIN.find((f) => f.name === "Greek yogurt cup");
  assert.equal(y.serving, "1 cup (150 g)");
  assert.deepEqual(L.portionOf(y, 1), { name: "Greek yogurt cup", protein_g: 16, fiber_g: 0, calories: 120 });
  assert.deepEqual(L.portionOf(y, 1.5), { name: "1½ × Greek yogurt cup", protein_g: 24, fiber_g: 0, calories: 180 });
  assert.equal(L.portionOf(y, 0.5).protein_g, 8);
  assert.equal(L.portionOf(y, 7).protein_g, 16, "unknown multiple falls back to one portion");
  assert.ok(L.EASY_PROTEIN.every((f) => f.serving), "every easy food has a serving line");
  assert.ok(L.bigMeal(95) && !L.bigMeal(80));
  assert.equal(L.sourceLabel("coach"), "Coach · AI");
  assert.equal(L.sourceLabel("entered"), "Entered");
  assert.equal(L.sourceLabel("nope"), "");
  assert.ok(!L.chatCompact([]) && L.chatCompact([{ role: "user", text: "hi" }]));
  const h = L.chatHistory([{ role: "user", text: "a" }, { role: "note", text: "offline" }, { role: "coach", text: "b" }, { role: "user", text: "" }]);
  assert.deepEqual(h, [{ role: "user", text: "a" }, { role: "coach", text: "b" }]);
  // A logged meal goes along as a log; after Undo it still goes along, marked, so the coach never says it wasn't saved.
  const meal = { id: 7, name: "Turkey sandwich", protein_g: 30, fiber_g: 4, calories: 420 }, sent = { name: "Turkey sandwich", protein_g: 30, fiber_g: 4, calories: 420 };
  assert.deepEqual(L.chatHistory([{ role: "coach", text: "Logged.", meal }]), [{ role: "coach", text: "Logged.", meal: sent }]);
  assert.deepEqual(L.chatHistory([{ role: "coach", text: "Logged.", meal: { ...meal, undone: true } }]), [{ role: "coach", text: "Logged.", meal: { ...sent, undone: true } }]);
});

test("Open Food Facts names are tidied", async () => {
  const { offName } = await import("../www/lib.js");
  assert.equal(offName({ brands: "FAIRLIFE", product_name: "fairlife Core Power Elite" }), "Fairlife Core Power Elite");
  assert.equal(offName({ brands: "Chobani, Danone", product_name: "Greek Yogurt  Plain" }), "Chobani Greek Yogurt Plain");
  assert.equal(offName({ brands: "", product_name: "KIRKLAND SIGNATURE protein bar" }), "Kirkland Signature protein bar");
  assert.equal(offName({ brands: "BBQ Co", product_name: "XL wings" }), "BBQ Co XL wings");
  assert.equal(offName({}), "Scanned food");
});

test("You tags lowercase the food's first letter unless the first word is all capitals", async () => {
  const { tagFood } = await import("../www/lib.js");
  assert.equal(tagFood("Salmon"), "salmon");
  assert.equal(tagFood("Spicy food"), "spicy food");
  assert.equal(tagFood("BBQ ribs"), "BBQ ribs");
  assert.equal(tagFood("eggs"), "eggs");
  assert.equal(tagFood("Greek yogurt"), "Greek yogurt");
  assert.equal(tagFood("Caesar salad"), "Caesar salad");
  assert.equal(tagFood("greek yogurt"), "greek yogurt");
  assert.equal(tagFood(""), "");
});

test("6.7 motion: toast line, goal crossing, count start (spec 17)", async () => {
  const { loggedLine, reachesGoal, countFrom } = await import("../www/lib.js");
  assert.equal(loggedLine("Protein shake", 45), "Protein shake · +45 g");
  assert.equal(loggedLine("1½ × Protein shake", 45.4), "Protein shake · +45 g");
  assert.equal(loggedLine("½ × Greek yogurt", 9), "Greek yogurt · +9 g");
  assert.equal(loggedLine("", 10), "Meal · +10 g");
  assert.equal(reachesGoal(90, 25, 110), true);
  assert.equal(reachesGoal(110, 25, 110), false, "already met: no second success");
  assert.equal(reachesGoal(50, 25, 110), false);
  assert.equal(reachesGoal(50, 25, 0), false);
  assert.equal(countFrom(72, 60, 95), 72, "retargets from the number on screen");
  assert.equal(countFrom(NaN, 60, 95), 60);
  assert.equal(countFrom(NaN, undefined, 95), 95);
});

test("6.8: photo size chips scale fiber and calories with protein", async () => {
  const L = await import("../www/lib.js");
  const base = { protein_g: 40, fiber_g: 6, calories: 520 };
  assert.deepEqual(L.rescaleMeal(base, 30), { protein_g: 30, fiber_g: 5, calories: 390 });
  assert.deepEqual(L.rescaleMeal(base, 40), base);
  assert.deepEqual(L.rescaleMeal({ protein_g: 0, fiber_g: 3, calories: 100 }, 5), { protein_g: 5, fiber_g: 3, calories: 100 });
});

test("6.8: pill reminders skip a logged day and a passed hour", async () => {
  const L = await import("../www/lib.js");
  assert.deepEqual(L.pillReminderDays("2026-12-13", false, 7, 8, 3), ["2026-12-13", "2026-12-14", "2026-12-15"]);
  assert.deepEqual(L.pillReminderDays("2026-12-13", true, 7, 8, 3), ["2026-12-14", "2026-12-15"]);
  assert.deepEqual(L.pillReminderDays("2026-12-31", false, 9, 8, 2), ["2027-01-01"]);
});

test("shotWeekPlan: days 2-4 only, skips avoided foods, likes first, varies by day", async () => {
  const L = await import("../www/lib.js");
  assert.equal(L.shotWeekPlan({ dayOfWeek: 1 }), null);
  assert.equal(L.shotWeekPlan({ dayOfWeek: 5 }), null);
  const p = L.shotWeekPlan({ dayOfWeek: 2, avoid: ["Yogurt", "eggs"], likes: ["salmon"] });
  assert.equal(p.ideas.length, 3);
  assert.ok(p.ideas.every((f) => !/yogurt|egg/i.test(f.name)));
  assert.match(p.ideas[0].name, /^Baked salmon/);
  assert.equal(p.protein_g, p.ideas.reduce((s, f) => s + f.protein_g, 0));
  const d3 = L.shotWeekPlan({ dayOfWeek: 3 });
  assert.notDeepEqual(d3.ideas.map((f) => f.name), L.shotWeekPlan({ dayOfWeek: 2 }).ideas.map((f) => f.name));
});

import { parseMg, doseSteps } from "../www/lib.js";
test("parseMg reads typed milligrams and refuses the rest", () => {
  assert.equal(parseMg("5"), 5);
  assert.equal(parseMg("2.5 mg"), 2.5);
  assert.equal(parseMg(",5"), 0.5);
  assert.equal(parseMg(""), null);
  assert.equal(parseMg("20 units"), null);
  assert.equal(parseMg("0"), null);
  assert.equal(parseMg("75"), null);
});
test("doseSteps groups logged doses into steps, oldest first", () => {
  const shots = [
    { day: "2026-12-01", label: "7.5 mg · Left arm" },
    { day: "2026-11-24", label: "5 mg · Right thigh" },
    { day: "2026-11-17", label: "5 mg" },
    { day: "2026-11-10", label: "Left belly" },
    { day: "2026-11-03", label: "2.5 mg · Right belly" },
    { day: "2026-11-05", label: "pill" },
  ];
  assert.deepEqual(doseSteps(shots), [
    { mg: 2.5, from: "2026-11-03", last: "2026-11-03", count: 1 },
    { mg: 5, from: "2026-11-17", last: "2026-11-24", count: 2 },
    { mg: 7.5, from: "2026-12-01", last: "2026-12-01", count: 1 },
  ]);
  assert.deepEqual(doseSteps([{ day: "2026-11-03", label: "20 units" }]), []);
});
import { doseStrengths } from "../www/lib.js";
test("dose chips come from the label's pen strengths, none for compounded or pills", () => {
  assert.deepEqual(doseStrengths("Zepbound"), [2.5, 5, 7.5, 10, 12.5, 15]);
  assert.deepEqual(doseStrengths("Ozempic"), [0.25, 0.5, 1, 2]);
  assert.deepEqual(doseStrengths("Wegovy pill"), []);
  assert.deepEqual(doseStrengths("Compounded semaglutide"), []);
});
// Real-iPhone pass of 1.1.0 (Dec 17): USDA names and drinks listed in grams.
import { offName, offUnits, offServings, isDrinkName } from "../www/lib.js";
test("USDA hyphen gaps close: Ultra- Filtered reads Ultra-Filtered", () => {
  assert.equal(offName({ brands: "Fairlife", product_name: "Fairlife Milk, Ultra- Filtered" }), "Fairlife Milk, Ultra-Filtered");
  assert.equal(offName({ brands: "Fairlife", product_name: "Fairlife Lactose- Free 2% Milk - 52 Fl Oz" }), "Fairlife Lactose-Free 2% Milk - 52 Fl Oz");
});
test("a drink listed in grams is measured in ml, fl oz and cups; foods made with one are not", () => {
  const milk = { product_name: "Fairlife Milk, Ultra- Filtered", serving_size: "240 g", serving_quantity: 240, nutriments: { proteins_serving: 13, "energy-kcal_serving": 100, proteins_100g: 5.42 } };
  const u = offUnits(milk);
  assert.deepEqual(u.units, ["serving", "ml", "floz", "cup"]); assert.equal(u.approx, true);
  assert.equal(offServings(milk, 240, "ml"), 1); assert.equal(offServings(milk, 120, "ml"), 0.5); assert.equal(offServings(milk, 1, "cup"), 1);
  const juice = { product_name: "Apple Juice", serving_size: "8 fl oz, 240 ml", serving_quantity: 240, nutriments: { proteins_serving: 0, "energy-kcal_serving": 110 } };
  assert.equal(offUnits(juice).approx, false, "a label in ml is exact");
  for (const n of ["Rich Milk Chocolate Hot Cocoa Mix", "Milk Chocolate Bar", "Green Tea Bags", "Whey Protein Powder Shake Mix", "Fairlife Yogurt, Ultra-Filtered, Peach", "Water Crackers", "Ground Coffee"])
    assert.equal(isDrinkName(n), false, n);
  for (const n of ["Fairlife Whole Ultra-Filtered Milk", "Chocolate Milk", "Protein Shake", "Orange Juice", "Coconut Water"]) assert.equal(isDrinkName(n), true, n);
  const cocoa = { product_name: "Hot Cocoa Mix", serving_size: "1 envelope, 20 g", serving_quantity: 20, nutriments: { proteins_serving: 1, "energy-kcal_serving": 80 } };
  assert.deepEqual(offUnits(cocoa).units, ["serving", "g", "oz"]);
});
import { offFood } from "../www/lib.js";
test("the serving is said once: \"1 serving, 240 g\" on the package reads \"1 serving · 240 g\"", () => {
  const n = { proteins_serving: 13, "energy-kcal_serving": 100 };
  assert.equal(offFood({ product_name: "Milk", serving_size: "1 serving, 240 g", serving_quantity: 240, nutriments: n }).per, "1 serving · 240 g");
  assert.equal(offFood({ product_name: "Milk", serving_size: "1 serving", serving_quantity: 240, nutriments: n }).per, "1 serving");
  assert.equal(offFood({ product_name: "Milk", serving_size: "240 g", serving_quantity: 240, nutriments: n }).per, "1 serving · 240 g");
  assert.equal(offFood({ product_name: "Shake", serving_size: "1 bottle, 414 ml", serving_quantity: 414, nutriments: n }).per, "1 serving · 1 bottle, 414 ml");
});

// Item 23: shot reminders that follow a dose step-up.
test("doseStepUp: only a higher dose than the step before counts", async () => {
  const { doseStepUp, shotLabel } = await import("../www/lib.js");
  const sh = (day, mg) => ({ day, label: shotLabel(mg ? `${mg} mg` : "", "belly-left") });
  assert.equal(doseStepUp([sh("2026-11-01", 2.5), sh("2026-11-08", 2.5)]), null, "one step is not a step-up");
  assert.equal(doseStepUp([sh("2026-11-01", 5), sh("2026-11-08", 2.5)]), null, "a lower dose is not a step-up");
  assert.equal(doseStepUp([sh("2026-11-01", 0), sh("2026-11-08", 0)]), null, "no milligrams, no steps");
  const up = doseStepUp([sh("2026-11-15", 5), sh("2026-11-08", 2.5), sh("2026-11-01", 2.5)]);
  assert.deepEqual({ mg: up.mg, prev: up.prev, from: up.from, count: up.count, key: up.key }, { mg: 5, prev: 2.5, from: "2026-11-15", count: 1, key: "5@2026-11-15" });
});

test("shotNudges: night before, gentle days 2 and 3 for 4 weeks after a step-up, and the 4-week check-in", async () => {
  const { shotNudges, shotLabel } = await import("../www/lib.js");
  const sh = (day, mg) => ({ day, label: shotLabel(`${mg} mg`, "belly-left") });
  const all = { eve: true, after: true, month: true };
  const stepped = [sh("2026-11-15", 5), sh("2026-11-08", 2.5), sh("2026-11-01", 2.5)];
  const n = shotNudges({ shots: stepped, schedule: { every: 7 }, reminders: all, today: "2026-11-15", hourNow: 10 });
  assert.deepEqual(n.map((x) => [x.id, x.day, x.hour]), [[6, "2026-11-21", 19], [7, "2026-11-16", 12], [8, "2026-11-17", 12], [9, "2026-12-13", 9]]);
  assert.match(n[1].body, /5 mg/); assert.equal(n[3].title, "4 weeks on 5 mg");
  assert.ok(n.every((x) => !/should|increase|raise your dose/i.test(x.title + x.body)), "never suggests a dose");
  // Moments already past are left out (day 2 at 1 PM is gone, day 3 is still ahead).
  assert.deepEqual(shotNudges({ shots: stepped, schedule: { every: 7 }, reminders: all, today: "2026-11-16", hourNow: 13 }).map((x) => x.id), [6, 8, 9]);
  // Each switch works alone, and off means nothing.
  assert.deepEqual(shotNudges({ shots: stepped, schedule: { every: 7 }, reminders: { eve: true }, today: "2026-11-15", hourNow: 10 }).map((x) => x.id), [6]);
  assert.deepEqual(shotNudges({ shots: stepped, schedule: { every: 7 }, reminders: {}, today: "2026-11-15", hourNow: 10 }), []);
  // No step-up: only the night before. A lower dose is not a step-up either.
  const flat = [sh("2026-11-15", 2.5), sh("2026-11-08", 2.5)];
  assert.deepEqual(shotNudges({ shots: flat, schedule: { every: 7 }, reminders: all, today: "2026-11-15", hourNow: 10 }).map((x) => x.id), [6]);
  // Past 4 weeks on the stepped-up dose the gentle nudges stop (the 5th shot at 5 mg, day 28).
  const later = [sh("2026-12-13", 5), sh("2026-12-06", 5), sh("2026-11-29", 5), sh("2026-11-22", 5), ...stepped];
  assert.deepEqual(shotNudges({ shots: later, schedule: { every: 7 }, reminders: all, today: "2026-12-13", hourNow: 8 }).map((x) => x.id), [6, 9]);
  // The 4th shot on the new dose (day 21) still gets them.
  assert.deepEqual(shotNudges({ shots: later.slice(1), schedule: { every: 7 }, reminders: all, today: "2026-12-06", hourNow: 8 }).map((x) => x.id), [6, 7, 8, 9]);
  // Pills and no shots: nothing.
  assert.deepEqual(shotNudges({ shots: [{ day: "2026-11-15", label: "pill" }], reminders: all, today: "2026-11-15" }), []);
  assert.deepEqual(shotNudges({ shots: [], reminders: all }), []);
});

// Item 22: the doctor summary in sections.
test("doctorReport: dose steps, side-effect patterns, weight trend and eating, from logged data only", async () => {
  const { doctorReport, doctorReportLines, shotLabel } = await import("../www/lib.js");
  const days = Array.from({ length: 28 }, (_, i) => ({ day: addDays("2026-11-17", i), protein_g: 0, fiber_g: 0, water_oz: 0, symptoms: {} }));
  const at = (day) => days.find((d) => d.day === day);
  const shots = ["2026-11-17", "2026-11-24", "2026-12-01", "2026-12-08"].map((day, i) => ({ day, label: shotLabel(`${i < 3 ? 2.5 : 5} mg`, ["Left belly", "Right thigh", "Left arm", "Left belly"][i]) }));
  for (const s of shots) at(s.day).shot = true;
  // Nausea on days 2 and 3 after each of the first three shots, once on day 5.
  for (const d of ["2026-11-18", "2026-11-19", "2026-11-25", "2026-11-26", "2026-12-02", "2026-12-05"]) at(d).symptoms.nausea = 2;
  at("2026-12-02").symptoms.nausea = 3;
  // Constipation only in week 3; fatigue early, none in the last 7 days.
  at("2026-12-03").symptoms.constipation = 1; at("2026-12-04").symptoms.constipation = 1;
  at("2026-11-20").symptoms.fatigue = 1; at("2026-11-30").symptoms.fatigue = 1;
  for (const d of days.slice(0, 10)) { d.protein_g = 100; d.fiber_g = 20; d.meals = 2; d.water_oz = 60; }
  days[0].protein_g = 120; days[3].strength = true;
  const weights = [{ day: "2026-11-17", lb: 208 }, { day: "2026-12-01", lb: 205 }, { day: "2026-12-14", lb: 202 }, { day: "2026-10-01", lb: 215 }];
  const r = doctorReport({ days, shots, weights, goals: { protein: 110, fiber: 25, water: 64 }, schedule: { every: 7 } });
  assert.deepEqual(r.dose.steps.map((s) => [s.mg, s.from, s.count, s.stepUp]), [[2.5, "2026-11-17", 3, false], [5, "2026-12-08", 1, true]]);
  assert.equal(r.dose.shots, 4); assert.equal(r.dose.gaps, 0);
  assert.deepEqual(r.dose.sites, ["Left belly", "Right thigh", "Left arm"]);
  assert.deepEqual(r.effects.map((e) => [e.name, e.days, e.worst, e.note]), [
    ["nausea", 6, 3, "Mostly days 2–3 after a shot"], ["constipation", 2, 1, "Week 3 of 4"], ["fatigue", 2, 1, "None logged in the last 7 days"]]);
  assert.deepEqual([r.weight.start, r.weight.latest, r.weight.change, r.weight.perWeek, r.weight.count], [208, 202, -6, -1.6, 3], "only weigh-ins inside the period");
  assert.deepEqual([r.eating.foodDays, r.eating.protein, r.eating.goalDays, r.eating.water, r.eating.strengthDays], [10, 102, 1, 60, 1]);
  const lines = doctorReportLines(r).join("\n");
  assert.match(lines, /Dose steps: 2\.5 mg from 2026-11-17 \(3 shots\); 5 mg from 2026-12-08 \(1 shot, step-up\)\./);
  assert.match(lines, /4 doses logged in this period\. Sites used: left belly, right thigh, left arm\./);
  assert.match(lines, /nausea: mostly days 2–3 after a shot/);
  assert.match(lines, /down about 1\.6 lb a week over 3 weigh-ins/);
  assert.doesNotMatch(lines, /should|recommend|increase your|lower your/i, "no advice");
  // A missed week shows as a gap; one symptom day gets no pattern note; nothing logged gives empty sections.
  const gap = doctorReport({ days, shots: [shots[0], shots[3]], weights: [], goals: {}, schedule: { every: 7 } });
  assert.equal(gap.dose.gaps, 1); assert.equal(gap.weight, null);
  const quiet = doctorReport({ days: days.map((d) => ({ day: d.day, symptoms: d.day === "2026-12-10" ? { heartburn: 1 } : {} })), shots: [], weights: [] });
  assert.deepEqual(quiet.effects, [{ name: "heartburn", days: 1, worst: 1, note: "Week 4 of 4" }]);
  assert.equal(quiet.dose.shots, 0); assert.equal(quiet.eating.foodDays, 0);
  assert.equal(doctorReport({ days: [] }), null);
});

test("activityDay: today's steps, workout minutes in plain words, 7 bars and a neutral headline", async () => {
  const { activityDay, workoutWord } = await import("../www/lib.js");
  const at = (day, h = 0) => { const [y, m, d] = day.split("-").map(Number); return new Date(y, m - 1, d, h).toISOString(); };
  const buckets = [["2026-12-13", 4000], ["2026-12-14", 5000], ["2026-12-15", 6000], ["2026-12-16", 5000], ["2026-12-19", 5200], ["2026-12-01", 99999]].map(([d, value]) => ({ startDate: at(d), value }));
  const workouts = [{ workoutType: "walking", duration: 1500, startDate: at("2026-12-19", 8) }, { workoutType: "walking", duration: 600, startDate: at("2026-12-19", 18) }, { workoutType: "running", duration: 3000, startDate: at("2026-12-18", 8) }];
  const a = activityDay({ buckets, workouts, day: "2026-12-19" });
  assert.equal(a.steps, 5200); assert.equal(a.minutes, 35); assert.equal(a.label, "walk");
  assert.deepEqual(a.week.map((d) => d.steps), [4000, 5000, 6000, 5000, 0, 0, 5200]);
  assert.equal(a.headline, "A steady day"); assert.equal(a.any, true);
  assert.equal(activityDay({ buckets: [...buckets, { startDate: at("2026-12-19"), value: 4000 }], day: "2026-12-19" }).headline, "An active day");
  assert.equal(activityDay({ buckets: buckets.slice(0, 4), day: "2026-12-19" }).headline, "No steps yet today");
  assert.equal(activityDay({ buckets: buckets.slice(0, 4), day: "2026-12-19", isToday: false }).headline, "No steps that day");
  assert.equal(activityDay({ buckets: [{ startDate: at("2026-12-19"), value: 300 }], day: "2026-12-19" }).headline, "Today so far");
  const mixed = activityDay({ workouts: [{ workoutType: "yoga", duration: 1200, startDate: at("2026-12-19", 7) }, { workoutType: "traditionalStrengthTraining", duration: 1800, startDate: at("2026-12-19", 9) }], day: "2026-12-19" });
  assert.equal(mixed.label, "2 workouts"); assert.equal(mixed.minutes, 50); assert.equal(mixed.any, true);
  assert.equal(activityDay({ day: "2026-12-19" }).any, false);
  assert.equal(workoutWord("tableTennis"), "table tennis"); assert.equal(workoutWord("functionalStrengthTraining"), "strength training");
});

test("reminder times: a chosen time, or the usual one", async () => {
  const { reminderTime, isTime, minutesOf } = await import("../www/lib.js");
  assert.equal(reminderTime(undefined, "dose"), "09:00"); assert.equal(reminderTime({}, "dose", true), "08:00");
  assert.equal(reminderTime({ protein: "17:30" }, "protein"), "17:30");
  for (const bad of ["", "9:00", "24:00", "12:60", null]) { assert.equal(isTime(bad), false); assert.equal(reminderTime({ weigh: bad }, "weigh"), "08:00"); }
  assert.equal(minutesOf("16:05"), 965);
});
test("a missed log never ends the shot reminders, and a late dose is never called due", async () => {
  const { doseReminderDays: f } = await import("../www/lib.js");
  const s = { every: 7 };
  assert.deepEqual(f({ last: "2026-12-20", schedule: s, today: "2026-12-24" }).map((x) => [x.day, x.missed]), [["2026-12-27", false], ["2027-01-03", true], ["2027-01-10", true], ["2027-01-17", true]]);
  // 24 days with nothing logged: only the questions about the log are left.
  const late = f({ last: "2026-11-30", schedule: s, today: "2026-12-24" });
  assert.deepEqual(late.map((x) => x.day), ["2026-12-28", "2027-01-04", "2027-01-11"]); assert.ok(late.every((x) => x.missed));
  // On the day itself: before the time it still comes, after it only the next week does.
  assert.equal(f({ last: "2026-12-17", schedule: s, today: "2026-12-24", nowMin: 500 })[0].day, "2026-12-24");
  assert.equal(f({ last: "2026-12-17", schedule: s, today: "2026-12-24", nowMin: 540 })[0].day, "2026-12-31");
  assert.deepEqual(f({ last: null }), []);
});
test("the protein check skips today once the goal is met or the time has passed", async () => {
  const { proteinCheckDays: f } = await import("../www/lib.js");
  const t = "2026-12-24";
  assert.deepEqual(f({ today: t, nowMin: 600, n: 2 }), ["2026-12-24", "2026-12-25"]);
  assert.deepEqual(f({ today: t, metToday: true, nowMin: 600, n: 2 }), ["2026-12-25", "2026-12-26"]);
  assert.deepEqual(f({ today: t, nowMin: 960, n: 1 }), ["2026-12-25"]);
});
test("the night-before reminder follows its own time", async () => {
  const { shotNudges } = await import("../www/lib.js");
  const o = { shots: [{ day: "2026-12-18", label: "5 mg" }], schedule: { every: 7 }, reminders: { eve: true }, today: "2026-12-24", hourNow: 20, minuteNow: 15 };
  assert.deepEqual(shotNudges({ ...o, eveAt: "20:30" }).map((n) => [n.day, n.hour, n.minute]), [["2026-12-24", 20, 30]]);
  assert.deepEqual(shotNudges({ ...o, eveAt: "20:00" }), []);
});

// ---------- row 8: settings that follow the account to a new phone ----------
import { pickSettings, joinSettings, stampBook, weeklyGap, remember, starMeal, usuals } from "../www/lib.js";
const START = { schedule: { every: 7 }, reminders: { dose: true, protein: true, weigh: true, eve: false, after: false, month: false }, book: {} };
const food = (name, last, more = {}) => ({ name, protein_g: 20, fiber_g: 2, calories: 200, n: 1, last, fav: false, ...more });

test("settings: a phone nobody changed sends nothing, and a new phone takes what the account has", () => {
  assert.deepEqual(joinSettings(null, pickSettings(START), {}).set, {});
  const theirs = pickSettings({ schedule: { weekdays: [1, 4] }, measure: { w: "kg" }, glass: 12, reminders: { ...START.reminders, weigh: false }, reminderTimes: { dose: "20:30" }, keepRange: { low: 150, high: 156 }, book: { "lentil soup": food("Lentil soup", 5, { fav: true }) } });
  const j = joinSettings(null, pickSettings(START), theirs);
  assert.deepEqual(j.settings, theirs); assert.deepEqual(j.set, {});
});

test("settings: the first update from an older app uploads what is on the phone, never an empty copy", () => {
  const mine = pickSettings({ ...START, schedule: { every: 10 }, glass: 16, book: { eggs: food("Eggs", 9) } });
  const j = joinSettings(null, mine, {});
  assert.deepEqual(j.set, { schedule: { every: 10 }, glass: 16, book: { eggs: mine.book.eggs } });
});

test("settings: two phones that changed different things both keep their change, also inside reminders", () => {
  const base = pickSettings(START);
  const mine = pickSettings({ ...START, reminders: { ...START.reminders, weigh: false } });
  const theirs = pickSettings({ ...START, reminders: { ...START.reminders, eve: true }, schedule: { every: 14 }, reminderTimes: { dose: "07:15" } });
  const j = joinSettings(base, mine, theirs);
  assert.equal(j.settings.reminders.weigh, false); assert.equal(j.settings.reminders.eve, true);
  assert.deepEqual(j.settings.schedule, { every: 14 }); assert.deepEqual(j.settings.reminderTimes, { dose: "07:15" });
  assert.deepEqual(Object.keys(j.set), ["reminders"]);
});

test("settings: a value the account never had is not a change, so the other phone's choice comes through", () => {
  const j = joinSettings({}, pickSettings(START), { schedule: { weekdays: [2] } });
  assert.deepEqual(j.settings.schedule, { weekdays: [2] }); assert.deepEqual(j.set, {});
});

test("settings: a cleared range is cleared on the account too", () => {
  const j = joinSettings({ keepRange: { low: 150, high: 156 } }, {}, { keepRange: { low: 150, high: 156 } });
  assert.deepEqual(j.set, { keepRange: null });
});

test("usual foods: the last touched wins, counts are never added up, a removed one stays removed", () => {
  const a = food("Soup", 10, { n: 4 }), b = food("Soup", 5, { n: 3, at: 20, fav: true });
  assert.deepEqual(joinSettings(null, { book: { soup: a } }, { book: { soup: b } }).settings.book.soup, b);
  const old = { book: { soup: a, eggs: food("Eggs", 3) } };
  assert.deepEqual(Object.keys(joinSettings(old, { book: { soup: a } }, old).set.book), ["soup"], "deleted here");
  assert.deepEqual(joinSettings(old, old, { book: { soup: a } }).set, {}, "deleted there");
  const used = { ...a, n: 5, last: 40 };
  assert.deepEqual(joinSettings(old, { book: { soup: used } }, { book: {} }).settings.book, { soup: used }, "used here since: it stays");
});

test("row 32: a new phone gets the milestone dates and goal days, and each milestone keeps its earliest date", () => {
  const theirs = { earned: { "first-meal": "2026-09-01", "streak-7": "2026-10-02" }, goalDays: ["2026-10-01", "2026-10-02"] };
  const j = joinSettings(null, pickSettings({ ...START, earned: { "first-meal": "2026-12-24" }, goalDays: ["2026-12-24"] }), theirs);
  assert.deepEqual(j.settings.earned, theirs.earned); assert.equal("earned" in j.set, false);
  assert.deepEqual(j.set.goalDays, ["2026-10-01", "2026-10-02", "2026-12-24"]);
  assert.deepEqual(joinSettings(theirs, { ...theirs, earned: { "streak-7": "2026-09-20" } }, theirs).set, { earned: { "first-meal": "2026-09-01", "streak-7": "2026-09-20" } });
});

test("row 32: a goal day taken back stays gone on both phones, and nothing is sent twice", () => {
  const was = { goalDays: ["2026-12-01", "2026-12-02"] };
  assert.deepEqual(joinSettings(was, { goalDays: ["2026-12-01"] }, was).set, { goalDays: ["2026-12-01"] }, "taken back here");
  assert.deepEqual(joinSettings(was, was, { goalDays: ["2026-12-02"] }), { settings: { goalDays: ["2026-12-02"] }, set: {} }, "taken back there");
  assert.deepEqual(joinSettings(was, {}, was).set, { goalDays: null }, "the only days taken back");
  assert.deepEqual(joinSettings(was, was, was).set, {});
});

test("row 32: damaged milestone dates and days are left out, and 1,000 days are kept", () => {
  const p = pickSettings({ earned: { "protein-1": "2026-02-30", "Bad Id": "2026-01-01", "water-5": "2026-01-01" }, goalDays: ["2026-01-02", "2026-01-02", null, "x", "2026-01-01"] });
  assert.deepEqual(p, { earned: { "water-5": "2026-01-01" }, goalDays: ["2026-01-01", "2026-01-02"] });
  const many = Array.from({ length: 1005 }, (_, i) => new Date(Date.UTC(2022, 0, 1 + i)).toISOString().slice(0, 10));
  assert.deepEqual(pickSettings({ goalDays: many }).goalDays, many.slice(5));
  assert.deepEqual(pickSettings({ earned: {}, goalDays: [] }), {});
});

test("the answer to the usage question travels with the account, and a no is never turned into a yes", () => {
  assert.deepEqual(pickSettings({ usageShare: false }), { usageShare: false });
  assert.deepEqual(pickSettings({ usageShare: "yes", shareStats: true }), {}, "the old switch is not an answer to the new question");
  assert.deepEqual(joinSettings(null, {}, { usageShare: true }), { settings: { usageShare: true }, set: {} }, "a new phone gets the answer");
  assert.deepEqual(joinSettings(null, { usageShare: false }, {}).set, { usageShare: false }, "a no is kept too, so nobody is asked twice");
  assert.deepEqual(joinSettings(null, { usageShare: false }, { usageShare: true }).set, { usageShare: false });
  assert.equal(joinSettings(null, { usageShare: true }, { usageShare: false }).settings.usageShare, false);
  assert.equal(joinSettings({ usageShare: true }, { usageShare: true }, { usageShare: false }).settings.usageShare, false, "turned off on the other phone");
  assert.equal(joinSettings({ usageShare: true }, { usageShare: false }, { usageShare: true }).settings.usageShare, false, "turned off here");
});

test("settings: a wrong value is left out, so it never blocks the rest", () => {
  const p = pickSettings({ ...START, glass: 13, keepRange: { low: 160, high: 160 }, reminderTimes: { dose: "25:00", weigh: "07:30" }, measure: { w: "stone" }, book: { "": food("", 1), ok: food("Ok", 2.4, { calories: -3 }) } });
  assert.deepEqual(Object.keys(p).sort(), ["book", "reminderTimes", "reminders", "schedule"]);
  assert.deepEqual(p.reminderTimes, { weigh: "07:30" }); assert.equal(p.book.ok.calories, 0); assert.equal(Object.keys(p.book).length, 1);
});

test("a usual food is stamped only when it changed", () => {
  const before = { a: food("A", 1), b: food("B", 2) }, after = { a: before.a, b: { ...before.b, fav: true } };
  const s = stampBook(before, after, 99); assert.equal(s.a.at, undefined); assert.equal(s.b.at, 99); assert.equal(stampBook(before, before), before);
});

test("pinning an easy protein food keeps it, unpinning puts it back under Quick add", () => {
  const shake = EASY_PROTEIN.find((f) => f.name === "Protein shake");
  assert.deepEqual(remember({}, shake), {});
  const pinned = starMeal(remember({}, shake, { bump: false, pin: true }), shake.name, true);
  assert.equal(usuals(pinned)[0].name, "Protein shake"); assert.deepEqual(starMeal(pinned, shake.name, false), {});
});

test("row 16: after 14 days without a weekly shot the words point to the prescriber, and never name a dose to take", () => {
  assert.equal(weeklyGap(24, { every: 7 }), 24); assert.equal(weeklyGap(24, { weekdays: [1] }), 24);
  assert.equal(weeklyGap(24, { every: 14 }), 0); assert.equal(weeklyGap(24, { weekdays: [1, 4] }), 0); assert.equal(weeklyGap(null, { every: 7 }), 0);
  assert.equal(focusFor({ shotDue: true, gapDays: 13 }).key, "shot");
  const f = focusFor({ gapDays: 24 }); // the due day passed long ago, so shotDue is false by then
  assert.equal(f.key, "gap"); assert.match(f.text, /24 days.*prescriber or pharmacist/); assert.ok(!/take|restart|skip|shot day/i.test(f.text));
});

test("two saved copies are joined: older first, the newer one wins, nothing twice", async () => {
  const { joinSaved } = await import("../www/lib.js"), j = (a, b) => JSON.parse(joinSaved(JSON.stringify(a), JSON.stringify(b)));
  assert.deepEqual(j([{ id: "a", n: 1 }, { id: "b" }], [{ id: "a", n: 2 }, { id: "c" }]), [{ id: "b" }, { id: "a", n: 2 }, { id: "c" }]);
  assert.deepEqual(j([{ role: "coach", text: "Hi" }], [{ role: "coach", text: "Hi" }]), [{ role: "coach", text: "Hi" }]);
  assert.deepEqual(j({ "2026-12-23": 1, "2026-12-24": 1 }, { "2026-12-24": 2 }), { "2026-12-23": 1, "2026-12-24": 2 });
  assert.equal(joinSaved("{broken", "[1]"), "[1]"); assert.equal(joinSaved("[1]", "null"), "[1]");
});
