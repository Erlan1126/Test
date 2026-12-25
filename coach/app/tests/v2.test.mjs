import { test } from "node:test";
import assert from "node:assert/strict";
import { proteinFor, halfLife, doseNumber, medLevels, cyclePattern, weightStats, proteinStreak, strengthThisWeek, earnedBadges, doctorSummary, addDays } from "../www/lib.js";
import { yearlySaving, textPdf } from "../www/lib.js";

test("protein from goal weight", () => {
  assert.equal(proteinFor(160), 100); // 72.6 kg x 1.4 = 101.6 -> 100
  assert.equal(proteinFor(130), 85);
  assert.equal(proteinFor(300), 120); // capped at the advisory's 120 g
  assert.equal(proteinFor(90), 80);   // floor 80 g
  assert.equal(proteinFor(""), null);
});
test("half-life by medicine", () => {
  assert.equal(halfLife("Wegovy"), 7);
  assert.equal(halfLife("Compounded tirzepatide"), 5);
  assert.equal(halfLife(""), 6);
});
test("dose number", () => {
  assert.equal(doseNumber("2.5 mg · Left belly"), 2.5);
  assert.equal(doseNumber("Left belly"), null);
  assert.equal(doseNumber(".5 mg"), 0.5);
  assert.equal(doseNumber("20 units"), null);
  assert.deepEqual(medLevels([{ day: "2026-12-01", label: "1 mg" }], "Other", "2026-12-01", "2026-12-08"), []);
});
test("medicine level rises after a shot and falls later", () => {
  const lv = medLevels([{ day: "2026-12-01", label: "5 mg" }], "Zepbound", "2026-12-01", "2026-12-15");
  assert.equal(lv[0].v, 0);
  const peak = lv.findIndex((p) => p.v === 1);
  assert.ok(peak > 0 && peak <= 6, `peak at ${peak}`);
  assert.ok(lv[lv.length - 1].v < 0.3);
  assert.deepEqual(medLevels([], "Ozempic", "2026-12-01", "2026-12-02"), []);
});
test("cycle pattern needs two weeks and repeats", () => {
  const days = [];
  for (let i = 0; i < 21; i++) {
    const day = addDays("2026-11-01", i), c = i % 7;
    days.push({ day, shot: c === 0, symptoms: c === 1 || c === 2 ? { nausea: 1 } : {} });
  }
  const p = cyclePattern(days);
  assert.deepEqual(p.days, [2, 3]);
  assert.match(p.text, /days 2 and 3/);
  assert.equal(cyclePattern(days.slice(0, 7)).text, "");
});
test("weight stats and regain watch", () => {
  const w = weightStats([{ day: "2026-11-01", lb: 220 }, { day: "2026-11-29", lb: 210 }, { day: "2026-11-15", lb: 214 }], 180);
  assert.equal(w.lost, 10);
  assert.equal(w.perWeek, 2.5);
  assert.equal(w.toGo, 30);
  assert.equal(w.regain, false);
  assert.equal(weightStats([{ day: "2026-11-01", lb: 200 }, { day: "2026-11-10", lb: 206.5 }]).regain, true);
  assert.equal(weightStats([]), null);
});
test("protein streak ignores an unfinished today", () => {
  const d = (day, p) => ({ day, protein_g: p });
  assert.equal(proteinStreak([d("2026-12-09", 100), d("2026-12-10", 100), d("2026-12-11", 20)], 90), 2);
  assert.equal(proteinStreak([d("2026-12-09", 10), d("2026-12-10", 100), d("2026-12-11", 95)], 90), 2);
});
test("strength this week and badges", () => {
  const days = [{ day: "2026-12-05", strength: 1, protein_g: 100, water_oz: 70 }, { day: "2026-12-09", strength: 1, protein_g: 100, water_oz: 70, shot: true }, { day: "2026-12-11", protein_g: 100, water_oz: 10 }];
  assert.equal(strengthThisWeek(days, "2026-12-11"), 2);
  assert.equal(strengthThisWeek(days, "2026-12-13"), 1);
  const b = earnedBadges({ days, goals: { protein: 90, water: 64 }, weights: 1 });
  assert.deepEqual(b, ["first-meal", "first-shot", "protein-1", "strong-2"]);
});
test("doctor summary adds weight and strength", () => {
  const s = doctorSummary([{ day: "2026-12-10", protein_g: 80, fiber_g: 10, water_oz: 40, shot: false, symptoms: {}, strength: 1 }], { protein: 90, fiber: 25, water: 64 }, "Ozempic",
    { weight: { count: 2, start: 200, first: "2026-11-01", latest: 190, last: "2026-12-01", lost: 10, pct: 5 } });
  assert.match(s, /down 10 lb, 5%/);
  assert.match(s, /Strength training on 1 day/);
});
import { dayTotals, mergeDays, statusLine } from "../www/lib.js";
test("client day totals match the server's", () => {
  const t = dayTotals([{ protein_g: 20, fiber_g: 2, calories: 100 }], [{ kind: "water", amount: 8 }, { kind: "weight", amount: 190 }, { kind: "strength", amount: 30 }, { kind: "symptom", label: "nausea", amount: 2 }]);
  assert.deepEqual(t, { protein_g: 20, fiber_g: 2, calories: 100, water_oz: 8, shot: false, strength: 1, weight: 190, symptoms: { nausea: 2 } });
});
test("phone-saved items join history days", () => {
  const days = [{ day: "2026-12-10", protein_g: 50, fiber_g: 5, water_oz: 0, shot: false, symptoms: {} }];
  const m = mergeDays(days, [{ path: "/meals", body: { day: "2026-12-10", quick: { name: "Shake", protein_g: 30, fiber_g: 1, calories: 160 } } }, { path: "/logs", body: { day: "2026-12-10", kind: "strength", amount: 30 } }, { path: "/logs", body: { day: "2026-12-11", kind: "weight", amount: 180 } }]);
  assert.equal(m[0].protein_g, 80);
  assert.equal(m[0].strength, 1);
  assert.equal(m[0].weight, null);
});
test("status line covers rough days, stopping and regain", () => {
  const week = { dayOfWeek: 2, due: false };
  assert.equal(statusLine({ proteinLeft: 50, week, roughDay: true, roughDays: [2, 3] }), "Days 2 and 3 after your shot tend to be harder. Plan easy protein.");
  assert.equal(statusLine({ proteinLeft: 50, week, roughDay: true }), "Day 2 after your shot tends to be harder. Plan easy protein.");
  assert.notEqual(statusLine({ proteinLeft: 50, week: { due: true }, status: "stopped", mealsCount: 1 }), "Shot day. Log it when it's done.");
  assert.match(statusLine({ proteinLeft: 50, regain: true, mealsCount: 2 }), /Up a little from your low/);
});
import { isPill, waitToEat } from "../www/lib.js";
test("compounded units and pills", () => {
  assert.equal(isPill("Foundayo"), true);
  assert.equal(isPill("Zepbound"), false);
  assert.equal(waitToEat("Wegovy pill"), true);
  assert.equal(waitToEat("Foundayo"), false);
});

import { proteinPerMeal, maintainStatus, bestStreak, toCSV } from "../www/lib.js";
test("protein per meal", () => { assert.equal(proteinPerMeal(100), 25); assert.equal(proteinPerMeal(120), 30); assert.equal(proteinPerMeal(60), 20); });
test("maintenance range", () => {
  const e = [{ day: "2026-11-20", lb: 171 }, { day: "2026-11-27", lb: 169 }, { day: "2026-12-04", lb: 174 }];
  const m = maintainStatus(e, { low: 165, high: 172 });
  assert.equal(m.state, "above"); assert.equal(m.inRange, 2); assert.equal(m.of, 3); assert.equal(m.over, 2);
  assert.equal(maintainStatus(e, null), null);
  assert.equal(maintainStatus([{ day: "2026-12-04", lb: 168 }], { low: 165, high: 172 }).state, "in");
});
test("best streak counts consecutive goal days", () => {
  const days = []; for (let i = 0; i < 14; i++) days.push({ day: addDays("2026-11-30", i), protein_g: [3, 4, 5, 6, 10].includes(i) ? 50 : 110 });
  assert.equal(bestStreak(days, 100), 3);
  assert.equal(bestStreak([], 100), 0);
});
test("csv export", () => {
  const c = toCSV([{ day: "2026-12-10", protein_g: 90.4, fiber_g: 20, calories: 1500, water_oz: 64, shot: true, strength: 1, symptoms: { nausea: 2 } }], [{ day: "2026-12-10", lb: 200.2 }]);
  const lines = c.split("\n"); assert.equal(lines.length, 2);
  assert.equal(lines[1], "2026-12-10,90,20,1500,64,yes,1,200.2,nausea 2/3,,,");
  const shots = [{ day: "2026-12-10", label: "2.5 mg · Left belly" }, { day: "2026-12-03", label: "2.5 mg" }];
  const s = toCSV([{ day: "2026-12-09", protein_g: 80, fiber_g: 9, calories: 0, water_oz: 0 }, { day: "2026-12-10", protein_g: 90, fiber_g: 20, calories: 1500, water_oz: 64, shot: true }], [], shots, "Zepbound").split("\n");
  assert.ok(s[0].startsWith("\ufeffdate,") && s[0].endsWith("dose,injection_site,current_medicine"), "opens in Excel with accents intact");
  assert.ok(s[1].endsWith(",,,"), "no medicine on a day without a dose");
  assert.ok(s[2].endsWith('2.5 mg,Left belly,Zepbound'), s[2]);
  assert.ok(toCSV([{ day: "2026-12-10", protein_g: 1, fiber_g: 1, water_oz: 1, shot: true }], [], [{ day: "2026-12-10", label: "pill" }], "Wegovy pill").endsWith(",,,Wegovy pill"));
});

import { healthImports } from "../www/lib.js";
test("apple health imports fill gaps only", () => {
  const at = (d, h) => new Date(`${d}T${String(h).padStart(2, "0")}:00:00`).toISOString();
  const r = healthImports({
    samples: [
      { value: 90, startDate: at("2026-12-08", 7) }, { value: 89.5, startDate: at("2026-12-08", 20) }, // latest of the day wins
      { value: 91, startDate: at("2026-12-09", 7) },                                                   // Goodserving already has it
      { value: 88, startDate: at("2026-12-10", 7), sourceId: "com.erlenco.sately" },                   // our own write
      { value: 86, startDate: at("2026-12-06", 7), sourceId: "com.erlanandco.goodserving" },           // our own write, Android
      { value: 87, startDate: at("2026-12-07", 7) },                                                   // imported before
    ],
    workouts: [
      { workoutType: "traditionalStrengthTraining", duration: 1800, startDate: at("2026-12-08", 18) },
      { workoutType: "running", duration: 1800, startDate: at("2026-12-09", 18) },
      { workoutType: "functionalStrengthTraining", duration: 2400, startDate: at("2026-12-10", 18) },
    ],
    weightDays: ["2026-12-09"], strengthDays: ["2026-12-10"], seen: ["w:2026-12-07"],
  });
  assert.deepEqual(r.weights, [{ day: "2026-12-08", lb: 197.3 }]);
  assert.deepEqual(r.strength, [{ day: "2026-12-08", minutes: 30 }]);
});

import { remember, starMeal, usuals, isStarred } from "../www/lib.js";
test("usuals: remember, star, order, cap", () => {
  let b = {};
  b = remember(b, { name: "Chicken salad", protein_g: 32.4, fiber_g: 5, calories: 420 }, { now: 1 });
  b = remember(b, { name: "  chicken  SALAD ", protein_g: 30, fiber_g: 5, calories: 400 }, { now: 2 });
  b = remember(b, { name: "Tuna wrap", protein_g: 28, fiber_g: 3, calories: 380 }, { now: 3 });
  b = remember(b, { name: "Protein shake", protein_g: 30, fiber_g: 1, calories: 160 }, { now: 4 }); // easy protein: skipped
  assert.equal(Object.keys(b).length, 2);
  assert.equal(b["chicken salad"].n, 2);
  assert.equal(b["chicken salad"].protein_g, 30);
  assert.deepEqual(usuals(b).map((x) => x.name), ["Tuna wrap", "chicken SALAD"]); // most recent first
  b = starMeal(b, "Chicken Salad", true);
  assert.ok(isStarred(b, "chicken salad"));
  assert.equal(usuals(b)[0].fav, true);
  const seeded = remember(b, { name: "Tuna wrap", protein_g: 99 }, { now: 9, bump: false });
  assert.equal(seeded["tuna wrap"].protein_g, 28); // seeding never overwrites
  let big = {};
  for (let i = 0; i < 70; i++) big = remember(big, { name: `Meal ${i}`, protein_g: 10 }, { now: i, max: 60 });
  assert.equal(Object.keys(big).length, 60);
  assert.ok(!big["meal 0"] && big["meal 69"]);
});

import { offFood } from "../www/lib.js";
test("Open Food Facts product to numbers", () => {
  const yog = { product_name: "Greek Yogurt", brands: "Fage, Total", serving_size: "170 g", serving_quantity: 170, nutriments: { proteins_100g: 10.3, fiber_100g: 0, "energy-kcal_100g": 54 } };
  assert.deepEqual(offFood(yog), { name: "Fage Greek Yogurt", per: "1 serving · 170 g", missing: [], protein_g: 17.5, fiber_g: 0, calories: 92 });
  const bar = { product_name: "Protein bar", serving_size: "1 bar (60 g)", nutriments: { proteins_serving: 20, fiber_serving: 9, "energy-kcal_serving": 200 } };
  assert.deepEqual(offFood(bar, 2), { name: "Protein bar", per: "1 serving · 1 bar, 60 g", missing: [], protein_g: 40, fiber_g: 18, calories: 400 });
  // Codex audit 12: serving kcal plus protein only per 100 g must still give protein.
  const mix = { product_name: "Jerky", serving_quantity: 50, nutriments: { "energy-kcal_serving": 120, proteins_100g: 20 } };
  const m = offFood(mix);
  assert.equal(m.protein_g, 10); assert.equal(m.calories, 120); assert.deepEqual(m.missing, ["fiber_g"]);
  const plain = { product_name: "Oats", nutriments: { proteins_100g: 13, fiber_100g: 10, "energy-kcal_100g": 380 } };
  assert.equal(offFood(plain).per, "100 g");
  assert.equal(offFood({ product_name: "Water", nutriments: {} }).per, null);
  assert.equal(offFood(null), null);
});

test("progress photos: index, order, pair", async () => {
  const { addPhoto, dropPhoto, photoPair } = await import("../www/lib.js");
  let l = addPhoto([], { id: "b", day: "2026-12-10", lb: 200 });
  l = addPhoto(l, { id: "a", day: "2026-10-01", lb: 212.5 });
  assert.deepEqual(l.map((x) => x.id), ["a", "b"]);
  l = addPhoto(l, { id: "b", day: "2026-12-10", lb: 199 });
  assert.equal(l.length, 2);
  const p = photoPair(l);
  assert.equal(p.days, 70); assert.equal(p.lost, 13.5);
  assert.equal(photoPair(dropPhoto(l, "a")), null);
  assert.equal(photoPair([{ id: "x", day: "2026-01-01" }, { id: "y", day: "2026-01-08" }]).lost, null);
});

test("goal days are kept and never shrink", async () => {
  const { mergeGoalDays } = await import("../www/lib.js");
  let g = mergeGoalDays([], [{ day: "2026-12-01", protein_g: 110 }, { day: "2026-12-02", protein_g: 40 }], 100);
  assert.deepEqual(g, ["2026-12-01"]);
  g = mergeGoalDays(g, [{ day: "2026-12-03", protein_g: 100 }], 100);
  assert.equal(g.length, 2);
  assert.equal(mergeGoalDays(g, [], 100).length, 2);
  // Real-iPhone pass: a day inside the loaded history that no longer meets the goal (goal raised, meal removed) stops counting.
  assert.deepEqual(mergeGoalDays(["2026-11-01", "2026-12-01", "2026-12-03"], [{ day: "2026-12-01", protein_g: 110 }, { day: "2026-12-02", protein_g: 40 }, { day: "2026-12-03", protein_g: 100 }], 120), ["2026-11-01"]);
});

test("no emoji, mascot or glyph icons in the app's code", async () => {
  const { readFileSync } = await import("node:fs");
  for (const f of ["app.js", "lib.js", "index.html"]) {
    const src = readFileSync(new URL(`../www/${f}`, import.meta.url), "utf8");
    assert.doesNotMatch(src, /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{23F3}\u{2705}]/u, `${f} has an emoji`);
    assert.doesNotMatch(src, /[✓★☆▼▲▥‹›]/u, `${f} has a glyph icon`);
    assert.doesNotMatch(src, /Sprout|sprout\(|Nunito|nunito/, `${f} mentions the old look`);
  }
});

test("yearly saving vs twelve months", () => {
  assert.equal(yearlySaving(12.99, 79.99), 48);
  assert.equal(yearlySaving(12.99, 155.88), 0);
  assert.equal(yearlySaving(0, 79.99), 0);
  assert.equal(yearlySaving(undefined, 79.99), 0);
});

test("doctor summary PDF is a valid multi-page text PDF", () => {
  const body = Array.from({ length: 120 }, (_, i) => `Line ${i + 1}: protein (avg) 98 g – water 64 oz → fine`).join("\n");
  const pdf = textPdf("GLP-1 summary", body, { footer: "Made with Goodserving" });
  assert.ok(pdf.startsWith("%PDF-1.4"));
  assert.ok(pdf.trimEnd().endsWith("%%EOF"));
  assert.match(pdf, /\/Count 3 /);
  assert.ok(!/[^\x00-\xff]/.test(pdf), "only single-byte characters");
  assert.match(pdf, /\\\(avg\\\)/);
  // xref offsets point at the objects
  const start = +/startxref\n(\d+)/.exec(pdf)[1];
  assert.ok(pdf.slice(start).startsWith("xref"));
  const offs = [...pdf.slice(start).matchAll(/^(\d{10}) 00000 n/gm)].map((m) => +m[1]);
  offs.forEach((o, i) => assert.ok(pdf.slice(o).startsWith(`${i + 1} 0 obj`)));
});

test("inline icon sprite in index.html matches icons.svg", async () => {
  const { readFileSync } = await import("node:fs");
  const { inlineSprite, START, END } = await import("../scripts/inline-icons.mjs");
  const html = readFileSync(new URL("../www/index.html", import.meta.url), "utf8");
  const svg = readFileSync(new URL("../www/icons.svg", import.meta.url), "utf8");
  const got = html.slice(html.indexOf(START) + START.length, html.indexOf(END)).trim();
  assert.equal(got, inlineSprite(svg).trim(), "run: node scripts/inline-icons.mjs");
  const app = readFileSync(new URL("../www/app.js", import.meta.url), "utf8");
  const ids = new Set([...svg.matchAll(/id="i-([a-z-]+)"/g)].map((m) => m[1]));
  for (const m of app.matchAll(/(?:ic|anchor|listRow\("\w+",)\s*\(?"([a-z-]+)"/g)) assert.ok(ids.has(m[1]), `icon ${m[1]} is not in icons.svg`);
  for (const m of html.matchAll(/href="#i-([a-z-]+)"/g)) assert.ok(ids.has(m[1]), `icon ${m[1]} is not in icons.svg`);
});

test("serving sizes never show brackets inside brackets", async () => {
  const { servingText, offFood } = await import("../www/lib.js");
  assert.equal(servingText("1 bottle (414 ml)"), "1 bottle, 414 ml");
  assert.equal(servingText("1 envelope (20g)"), "1 envelope, 20 g");
  assert.equal(servingText("11 fl oz (325 ml)"), "11 fl oz, 325 ml");
  assert.equal(servingText("30g"), "30 g");
  const f = offFood({ product_name: "Shake", serving_size: "1 bottle (414 ml)", nutriments: { proteins_serving: 30 } });
  assert.equal(f.per, "1 serving · 1 bottle, 414 ml");
  assert.ok(!/\(.*\(/.test(f.per));
});

import { forgetMeal, hideUsual, milestoneDates } from "../www/lib.js";
test("usuals: a deleted meal leaves, an older or pinned one stays, and its old numbers come back", () => {
  const sat = new Date("2026-12-19T12:00:00").getTime(), mon = new Date("2026-12-21T12:00:00").getTime();
  const y = { name: "Vanilla yogurt", protein_g: 12, fiber_g: 0, calories: 130 }, y2 = { ...y, protein_g: 14, calories: 150 };
  // Logged once, deleted: gone.
  assert.deepEqual(forgetMeal(remember({}, y, { now: mon }), y, "2026-12-21"), {});
  // Only seen on Today (Coach logged it), deleted: gone.
  assert.deepEqual(forgetMeal(remember({}, y, { now: mon, bump: false }), y, "2026-12-21"), {});
  // Saturday's 130 calories, a 150 one on Monday, deleted: 130 again.
  let b = remember(remember({}, y, { now: sat }), y2, { now: mon });
  assert.equal(b["vanilla yogurt"].calories, 150);
  b = forgetMeal(b, y2, "2026-12-21");
  assert.equal(b["vanilla yogurt"].calories, 130); assert.equal(b["vanilla yogurt"].protein_g, 12);
  // Seen on Saturday without a count, a Monday copy deleted: stays.
  assert.ok(forgetMeal(remember({}, y, { now: sat, bump: false }), y, "2026-12-21")["vanilla yogurt"]);
  // Pinned stays.
  assert.ok(forgetMeal(starMeal(remember({}, y, { now: mon }), y.name, true), y, "2026-12-21")["vanilla yogurt"]);
});
test("usuals: removed by hand stays away until it is logged or pinned again", () => {
  const y = { name: "Test food", protein_g: 12, fiber_g: 0, calories: 130 };
  let b = hideUsual(remember({}, y), y.name);
  assert.deepEqual(usuals(b), []);
  assert.deepEqual(usuals(remember(b, y, { bump: false })), [], "Today seeing the meal doesn't bring it back");
  assert.equal(usuals(remember(b, y)).length, 1);
  assert.equal(usuals(starMeal(b, y.name, true)).length, 1);
});
test("milestones: each date is the day it was reached", () => {
  const d = (day, protein_g, x = {}) => ({ day, protein_g, water_oz: 0, strength: 0, ...x });
  const r = milestoneDates({ goals: { protein: 100, water: 64 }, weightDays: ["2026-12-15", "2026-12-01", "2026-12-08", "2026-12-20"],
    days: [d("2026-12-12", 110), d("2026-12-10", 40), d("2026-12-11", 105, { shot: true }), d("2026-12-13", 120)] });
  assert.deepEqual(r, { "first-meal": "2026-12-10", "first-shot": "2026-12-11", "protein-1": "2026-12-11", "streak-3": "2026-12-13", "weigh-4": "2026-12-20" });
});
