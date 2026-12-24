// Row 33: renaming a meal. What counts as the same food, and what a rename may do to the saved foods.
import { test } from "node:test";
import assert from "node:assert/strict";
import { sameDish, renameInBook, remember, starMeal, withEdits, amountText } from "../www/lib.js";

test("small fixes are saved without a question", () => {
  for (const [a, b] of [["brocoli", "broccoli"], ["egg", "eggs"], ["Turkey wrap", "turkey  wrap"], ["Turkey wrap", "Turkey wrap with cheese"], ["berry smoothie", "berries smoothie"],
    ["rice and chicken", "chicken with rice"], ["Greek yougurt", "Greek yogurt"], ["chikcen salad", "chicken salad"], ["Jalapeño toast", "jalapeno toast"], ["Mom's soup", "Mom’s soup"], ["2 eggs", "2 Eggs"]])
    assert.equal(sameDish(a, b), true, `${a} -> ${b}`);
});
test("a different food, or an unsure one, is asked", () => {
  for (const [a, b] of [["chocolate", "broccoli"], ["Milk chocolate", "Broccoli"], ["rice and chicken", "rice and beans"], ["butter", "batter"], ["pasta", "paste"], ["beef", "beet"], ["ham", "jam"],
    ["rice", "rice and beans"], ["salad", "salad with chicken"], ["milk", "milk chocolate"], ["2 eggs", "3 eggs"], ["Turkey wrap with cheese", "Turkey wrap"], ["steak", "steaks and fries"], ["yogurt", "no sugar yogurt"], ["lemon", "melon"], ["🍎", "🍌"], ["Coke", "Diet Coke"], ["Turkey wrap", "Turkey wrap without cheese"]])
    assert.equal(sameDish(a, b), false, `${a} -> ${b}`);
});
const day = "2026-12-24", now = Date.parse(`${day}T18:00:00`);
const choc = { name: "Chocolate", protein_g: 3, fiber_g: 1, calories: 235 }, broc = { name: "Broccoli", protein_g: 4, fiber_g: 5, calories: 55 };
test("a rename never changes another saved food's numbers or pin", () => {
  let b = starMeal(remember({}, broc, { now }), "Broccoli", true); b = remember(b, choc, { now });
  for (const moved of [false, true]) {
    const r = renameInBook(b, choc, { ...choc, name: "broccoli" }, day, { moved, now });
    assert.equal(r.chocolate, undefined);
    assert.deepEqual([r.broccoli.protein_g, r.broccoli.calories, r.broccoli.fav, r.broccoli.n], [4, 55, true, 2]);
  }
  const unpinned = starMeal(remember(remember({}, broc, { now }), choc, { now }), "Chocolate", true);
  assert.equal(renameInBook(unpinned, choc, { ...choc, name: "Broccoli" }, day, { now }).broccoli.fav, false, "a pin doesn't jump to another food");
});
test("the pin follows the same food, and stays behind when it is another one", () => {
  const b = starMeal(remember({}, choc, { now }), "Chocolate", true);
  assert.equal(renameInBook(b, choc, { ...choc, name: "Dark chocolate" }, day, { now })["dark chocolate"].fav, true);
  const r = renameInBook(b, choc, broc, day, { moved: true, now });
  assert.deepEqual([r.broccoli.fav, r.broccoli.calories, r.chocolate.fav, r.chocolate.calories], [false, 55, true, 235]);
});
test("a change waiting on the phone shows on its own day only", () => {
  const meals = [{ id: "7", name: "Chocolate", protein_g: 3 }], box = [{ method: "PUT", path: "/meals/7", day, body: { name: "Broccoli", protein_g: 4 } }];
  assert.equal(withEdits(meals, box, day)[0].name, "Broccoli");
  assert.equal(withEdits(meals, box, "2026-12-23"), meals);
});
test("amounts read as words", () => assert.deepEqual([["cup", 1], ["cup", 2], ["serving", 1.5], ["g", 240], ["serving", 0.5], ["g", 0]].map((x) => amountText(...x)), ["1 cup", "2 cups", "1.5 servings", "240 g", "0.5 serving", ""]));
