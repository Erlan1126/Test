import { test } from "node:test";
import assert from "node:assert/strict";
import { offFood, offLabel, labelNotes } from "../www/lib.js";

// A typical peanut butter entry: per-serving protein/kcal, fat etc. only per 100 g.
const pb = { product_name: "Creamy Peanut Butter", brands: "Jif", serving_size: "2 tbsp (32 g)", serving_quantity: 32,
  nutriments: { proteins_serving: 7, "energy-kcal_serving": 190, fiber_serving: 2, fat_100g: 50, carbohydrates_100g: 25, sugars_100g: 9.4, sodium_100g: 0.44 } };

test("offLabel: fills fat, carbs, sugar, sodium on the serving basis offFood picked", () => {
  assert.deepEqual(offLabel(pb), { missing: [], fat_g: 16, carbs_g: 8, sugars_g: 3, sodium_mg: 141 });
  assert.equal(offLabel(pb, 2).fat_g, 32);
  const plain = { product_name: "Oats", nutriments: { proteins_100g: 13, fat_100g: 7 } };
  assert.deepEqual(offLabel(plain), { missing: ["carbs_g", "sugars_g", "sodium_mg"], fat_g: 7, carbs_g: null, sugars_g: null, sodium_mg: null });
  assert.equal(offLabel(null), null);
});

test("labelNotes: rich food gets the heavy note; protein per 100 calories gets one tip", () => {
  const n = labelNotes(offFood(pb), offLabel(pb));
  assert.match(n.heavy, /^Rich: 16 g fat/);
  assert.match(n.tip, /Light on protein for its calories \(3\.7 g per 100\)/);
  const yog = { product_name: "Greek yogurt", serving_quantity: 170, nutriments: { proteins_serving: 17, "energy-kcal_serving": 90, fat_serving: 0 } };
  const y = labelNotes(offFood(yog), offLabel(yog));
  assert.equal(y.heavy, null);
  assert.equal(y.tip, "Protein-dense: 18.9 g protein per 100 calories.");
  const soda = { product_name: "Cola", serving_quantity: 355, nutriments: { proteins_serving: 0, "energy-kcal_serving": 140, sugars_serving: 39 } };
  assert.match(labelNotes(offFood(soda), offLabel(soda)).heavy, /^Sweet: 39 g sugar/);
  // Missing protein or calories: no protein tip, never a guess.
  const thin = { product_name: "Mystery", nutriments: { "energy-kcal_100g": 300 } };
  assert.equal(labelNotes(offFood(thin), offLabel(thin)).tip, null);
  assert.deepEqual(labelNotes(null, null), { heavy: null, tip: null });
});
