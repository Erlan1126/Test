// Live barcode check: asks the real Open Food Facts with the exact URL, fields and app name the iPhone app uses,
// and runs the answers through the app's own offFood(). Catches the database changing shape or refusing us,
// which the stand-in in the gate can't. Needs internet (GitHub runners), so it runs as its own CI step.
import { offFood } from "../../app/www/lib.js";

const CODES = { "3017620422003": "Nutella (protein on the label)", "737628064502": "Thai peanut noodle kit", "5449000000996": "Coca-Cola (0 g protein)" };
const FIELDS = "product_name,generic_name,brands,serving_size,serving_quantity,nutriments";
let good = 0; const notes = [];
for (const [code, what] of Object.entries(CODES)) {
  try {
    const r = await fetch(`https://world.openfoodfacts.org/api/v2/product/${code}.json?fields=${FIELDS}`, { headers: { "User-Agent": "Goodserving/1.0 (iOS)" }, signal: AbortSignal.timeout(15_000) });
    const j = await r.json();
    if (j?.status !== 1 || !j.product) { notes.push(`${code} ${what}: not found (HTTP ${r.status})`); continue; }
    const f = offFood(j.product);
    if (!f?.name || !f.per) { notes.push(`${code} ${what}: found but no usable numbers`); continue; }
    console.log(`  ${code} ${what}: "${f.name}", ${f.per}: ${f.protein_g} g protein, ${f.fiber_g} g fiber, ${f.calories} cal${f.missing.length ? `, missing ${f.missing.join("/")}` : ""}`);
    good++;
  } catch (e) { notes.push(`${code} ${what}: ${e.name} ${e.message}`); }
}
for (const n of notes) console.log(`  ${n}`);
if (good < 2) { console.log(`Barcode lookup FAILED: only ${good} of ${Object.keys(CODES).length} real products came back usable.`); process.exit(1); }
console.log(`Barcode lookup works: ${good} of ${Object.keys(CODES).length} real products resolved through Open Food Facts.`);
