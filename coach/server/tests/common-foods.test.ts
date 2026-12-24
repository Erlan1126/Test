import test from "node:test";
import assert from "node:assert/strict";
import { allCommonFoods, commonFoods } from "../lib/common-foods.ts";
const top = (q: string) => commonFoods(q)[0]?.product_name;

test("everyday words find the plain food first", () => {
  const want: Record<string, string> = { egg: "Egg, boiled", eggs: "Egg, boiled", "boiled egg": "Egg, boiled", "scrambled eggs": "Scrambled eggs", banana: "Banana", "chicken breast": "Chicken breast, cooked",
    "greek yogurt": "Greek yogurt, nonfat, plain", rice: "White rice, cooked", "white rice": "White rice, cooked", "brown rice": "Brown rice, cooked", oatmeal: "Oatmeal, cooked", salmon: "Salmon, cooked", apple: "Apple",
    avocado: "Avocado", broccoli: "Broccoli", "cottage cheese": "Cottage cheese", "ground beef": "Ground beef, cooked", shrimp: "Shrimp, cooked", tofu: "Tofu", "black beans": "Black beans", "sweet potato": "Sweet potato",
    almonds: "Almonds", "peanut butter": "Peanut butter", "whole milk": "Milk, whole", "turkey breast": "Turkey, cooked", tuna: "Tuna, canned", spinach: "Spinach", strawberries: "Strawberries", potato: "Potato, baked",
    lentils: "Lentils", bacon: "Bacon", "cheddar cheese": "Cheddar cheese", bread: "White bread", pasta: "Pasta, cooked", steak: "Steak, cooked", blueberries: "Blueberries", orange: "Orange", carrots: "Carrots", hummus: "Hummus", edamame: "Edamame", toast: "Toast, white" };
  const wrong = Object.entries(want).filter(([q, n]) => top(q) !== n).map(([q, n]) => `${q}: ${top(q)}, expected ${n}`);
  assert.deepEqual(wrong, []);
});
test("the wider list finds these first too", () => {
  const want: Record<string, string> = { milk: "Milk, whole", chicken: "Chicken breast, cooked", yogurt: "Yogurt", "ground turkey": "Ground turkey, cooked", "turkey bacon": "Turkey bacon", "pork chop": "Pork chop, cooked", "hot dog": "Hot dog, no bun",
    "chicken nuggets": "Chicken nuggets", "tuna salad": "Tuna salad", "refried beans": "Refried beans", kefir: "Kefir", "almond milk": "Almond milk, unsweetened", "protein shake": "Protein shake, ready to drink", feta: "Feta cheese",
    pistachios: "Pistachios", bagel: "Bagel", pancakes: "Pancakes", granola: "Granola", "fried rice": "Fried rice", "mac and cheese": "Macaroni and cheese", "chicken soup": "Chicken soup", pineapple: "Pineapple", raspberries: "Raspberries",
    raisins: "Raisins", "mashed potatoes": "Mashed potatoes", fries: "French fries", zucchini: "Zucchini, raw", mushrooms: "Mushrooms", onion: "Onion", pickles: "Pickles", salsa: "Salsa", "orange juice": "Orange juice", popcorn: "Popcorn",
    donut: "Doughnut", butter: "Butter", mayo: "Mayonnaise", honey: "Honey", coffee: "Coffee, black", "ice cream": "Ice cream", corn: "Corn", peas: "Black-eyed peas", pear: "Pear" };
  const wrong = Object.entries(want).filter(([q, n]) => top(q) !== n).map(([q, n]) => `${q}: ${top(q)}, expected ${n}`);
  assert.deepEqual(wrong, []);
});
test("a whole word doesn't offer foods that only start with it", () => {
  assert.ok(!commonFoods("egg").some((p) => /eggplant/i.test(p.product_name!)));
  assert.ok(!commonFoods("ham").some((p) => /hamburger/i.test(p.product_name!)));
});
test("every row is complete, listed once, and its calories fit its protein", () => {
  const rows = allCommonFoods();
  assert.ok(rows.length >= 250);
  assert.equal(new Set(rows.map((p) => p.fdc_id)).size, rows.length);
  assert.equal(new Set(rows.map((p) => p.product_name)).size, rows.length);
  for (const p of rows) {
    const n = p.nutriments, g = p.serving_quantity!;
    assert.ok(p.product_name && p.serving_size && g > 0 && g <= 300, p.product_name!);
    for (const k of ["proteins", "fiber", "energy-kcal"]) assert.ok(Number.isFinite(n[`${k}_100g`]) && Number.isFinite(n[`${k}_serving`]), `${p.product_name} ${k}`);
      // Protein is held against the calories (4 kcal a gram, 15% slack for rounding).
    assert.ok(Number(n["proteins_100g"]) * 4 <= Number(n["energy-kcal_100g"]) * 1.15 + 2, p.product_name!);
    assert.equal(commonFoods(p.product_name!, 400).some((x) => x.fdc_id === p.fdc_id), true, `${p.product_name} can't be found by its own name`);
  }
});
test("half-typed words work, brands and unknown foods stay with the packaged search", () => {
  assert.equal(top("banan"), "Banana");
  assert.ok(commonFoods("chicken br").some((p) => p.product_name === "Chicken breast, cooked"));
  for (const q of ["chobani greek yogurt", "snickers egg", "core power", "", "a"]) assert.deepEqual(commonFoods(q), [], q);
});
test("numbers are for the serving shown", () => {
  const [egg] = commonFoods("egg");
  assert.equal(egg.serving_size, "1 egg, 50 g");
  assert.equal(egg.nutriments["proteins_serving"], 6.2);
  assert.equal(egg.nutriments["energy-kcal_serving"], 71.5);
});
