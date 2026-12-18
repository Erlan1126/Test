import { requireUser } from "@/lib/auth.ts";
import { handle, preflight } from "@/lib/http.ts";
import { limit } from "@/lib/limits.ts";
import { byBarcode } from "@/lib/fdc.ts";

// GET /api/food/barcode?code=0123... -> { found, product } in Open Food Facts shape (see lib/fdc.ts).
export const OPTIONS = preflight;
export const GET = handle(async (req) => {
  const u = await requireUser();
  await limit(`food:${u.id}`, 200, 3600, "That's a lot of lookups. Try again in a little while.", "food_limit");
  const product = await byBarcode(new URL(req.url).searchParams.get("code") ?? "");
  return { found: Boolean(product), product };
});
