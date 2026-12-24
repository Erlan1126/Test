// Food lookup from USDA FoodData Central (FDC) Branded Foods, used when Open Food Facts has no answer.
// FDC data is public domain (CC0); the source line "USDA FoodData Central" is shown with every result.
// Results are shaped like Open Food Facts products, so the app reuses offFood/offLabel unchanged.
// Needs env FDC_API_KEY (a free api.data.gov key, 1,000 requests an hour). Without it the routes answer 503.
import { q } from "./db.ts";
import { HttpError } from "./errors.ts";
import { commonFoods } from "./common-foods.ts";

// FDC_BASE_URL only for the QA stub server.
const BASE = process.env.FDC_BASE_URL || "https://api.nal.usda.gov/fdc/v1";
export const FDC_TIMEOUT_MS = 5000;
const HIT_DAYS = 30, MISS_DAYS = 1;
export const SOURCE = "USDA FoodData Central";

// FDC nutrient numbers -> Open Food Facts keys. FDC search gives Branded values per 100 g (or 100 ml).
const NUTRIENTS: Record<string, string> = {
  "203": "proteins", "291": "fiber", "208": "energy-kcal", "204": "fat", "205": "carbohydrates", "269": "sugars", "307": "sodium",
};

export type FdcFood = {
  fdcId?: number; description?: string; brandName?: string; brandOwner?: string; gtinUpc?: string;
  servingSize?: number; servingSizeUnit?: string; householdServingFullText?: string; packageWeight?: string;
  foodNutrients?: { nutrientNumber?: string; value?: number; unitName?: string }[];
};
export type OffProduct = {
  code: string; product_name: string; brands: string; serving_size: string | null; serving_quantity: number | null;
  quantity: string | null; nutriments: Record<string, number>; source: string; fdc_id: number | null;
};

/** Pure: "Dean'S" -> "Dean's", with a straight or a curly apostrophe. "O'Brien" stays. Also repairs names cached before this. */
export const fixApostrophes = (s: string) => s.replace(/(\w['\u2019])(S|T|D|M|Ll|Re|Ve)\b/g, (_, a: string, b: string) => a + b.toLowerCase());
const tidy = (p: OffProduct): OffProduct => ({ ...p, product_name: fixApostrophes(p.product_name), brands: fixApostrophes(p.brands) });
const r1 = (n: number) => Math.round(n * 1000) / 1000;
/** Pure: one FDC Branded food -> an Open Food Facts-shaped product. */
export function fdcToOff(f: FdcFood): OffProduct {
  const unit = (f.servingSizeUnit || "").toLowerCase();
  // Only gram and millilitre servings can be scaled from the per-100 values.
  const sq = f.servingSize && f.servingSize > 0 && /^(g|grm|ml|mlt)$/.test(unit) ? f.servingSize : null;
  const u = /^m/.test(unit) ? "ml" : "g";
  const nutriments: Record<string, number> = {};
  for (const n of f.foodNutrients ?? []) {
    const key = NUTRIENTS[String(n.nutrientNumber ?? "")];
    if (!key || typeof n.value !== "number" || !isFinite(n.value)) continue;
    // Open Food Facts keeps sodium in grams; FDC reports milligrams.
    const per100 = key === "sodium" ? n.value / 1000 : n.value;
    nutriments[`${key}_100g`] = r1(per100);
    if (sq) nutriments[`${key}_serving`] = r1((per100 * sq) / 100);
  }
  const house = (f.householdServingFullText || "").trim();
  // FDC writes "ULTRA- FILTERED", "LACTOSE- FREE": close the gap after a hyphen stuck to the word before it.
  const title = (s?: string) => fixApostrophes((s || "").toLowerCase().replace(/(\w)- +(?=\w)/g, "$1-").replace(/\b\w/g, (c) => c.toUpperCase()).trim());
  return {
    code: String(f.gtinUpc || ""),
    product_name: title(f.description),
    brands: title(f.brandName || f.brandOwner),
    serving_size: sq ? (house ? `${house.toLowerCase()}, ${sq} ${u}` : `${sq} ${u}`) : house || null,
    serving_quantity: sq,
    quantity: f.packageWeight || null,
    nutriments, source: SOURCE, fdc_id: f.fdcId ?? null,
  };
}

/** Pure: a scanned code and its other UPC/EAN/GTIN forms, as given first. Null if it isn't 6 to 14 digits. */
export function gtinForms(code: string): string[] | null {
  const c = code.trim();
  if (!/^\d{6,14}$/.test(c)) return null;
  const bare = c.replace(/^0+/, "") || "0";
  const forms = [c];
  for (const len of [12, 13, 14]) if (bare.length <= len) forms.push(bare.padStart(len, "0"));
  return [...new Set(forms)];
}
const sameGtin = (a: string, b: string) => a.replace(/^0+/, "") === b.replace(/^0+/, "");

function key() {
  const k = process.env.FDC_API_KEY;
  if (!k) throw new HttpError(503, "Food search isn't available right now. You can enter the numbers from the label.", "food_lookup_off");
  return k;
}
async function fdcSearch(query: string, pageSize: number): Promise<FdcFood[]> {
  const url = `${BASE}/foods/search?${new URLSearchParams({ query, dataType: "Branded", pageSize: String(pageSize), api_key: key() })}`;
  let res: Response;
  try { res = await fetch(url, { signal: AbortSignal.timeout(FDC_TIMEOUT_MS) }); }
  catch { throw new HttpError(504, "Food search is slow right now. Try again, or enter the numbers from the label.", "food_lookup_slow"); }
  if (res.status === 429) throw new HttpError(503, "Food search is busy. Try again in a few minutes.", "food_lookup_busy");
  if (!res.ok) { console.error("fdc search", res.status); throw new HttpError(502, "Food search didn't answer. Try again, or enter the numbers from the label.", "food_lookup_failed"); }
  const j = (await res.json()) as { foods?: FdcFood[] };
  return j.foods ?? [];
}

async function cached<T>(k: string, load: () => Promise<T | null>): Promise<T | null> {
  const [hit] = await q<{ data: T | null }>(
    `select data from food_cache where key = $1 and created_at > now() - make_interval(days => case when data is null then ${MISS_DAYS} else ${HIT_DAYS} end)`, [k]);
  if (hit) return hit.data;
  const data = await load();
  await q(`insert into food_cache (key, data) values ($1, $2) on conflict (key) do update set data = excluded.data, created_at = now()`,
    [k, data === null ? null : JSON.stringify(data)]);
  return data;
}

/** One product for a barcode, trying the code as scanned and then its 12, 13 and 14 digit forms. */
export async function byBarcode(code: string): Promise<OffProduct | null> {
  const forms = gtinForms(code);
  if (!forms) throw new HttpError(400, "That barcode doesn't look right.", "bad_barcode");
  const hit = await cached(`gtin:${forms[0].replace(/^0+/, "")}`, async () => {
    for (const f of forms) {
      const hit = (await fdcSearch(f, 5)).find((x) => x.gtinUpc && sameGtin(x.gtinUpc, f));
      if (hit) return fdcToOff(hit);
    }
    return null;
  });
  return hit && tidy(hit);
}

/** Plain foods first (our own short list), then up to 10 packaged foods from USDA. When USDA is slow or busy, the
 * plain foods are still shown. */
export async function search(words: string): Promise<OffProduct[]> {
  const norm = words.trim().toLowerCase().replace(/\s+/g, " ");
  const plain = commonFoods(norm);
  try {
    return [...plain, ...((await cached(`q:${norm}`, async () => (await fdcSearch(norm, 10)).map(fdcToOff))) ?? []).map(tidy)];
  } catch (e) {
    if (plain.length && e instanceof HttpError) return plain;
    throw e;
  }
}
