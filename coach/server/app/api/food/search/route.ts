import { requireUser, HttpError } from "@/lib/auth.ts";
import { handle, preflight } from "@/lib/http.ts";
import { limit } from "@/lib/limits.ts";
import { search } from "@/lib/fdc.ts";

// GET /api/food/search?q=greek+yogurt -> { products } (up to 10, Open Food Facts shape, see lib/fdc.ts).
export const OPTIONS = preflight;
export const GET = handle(async (req) => {
  const u = await requireUser();
  const words = (new URL(req.url).searchParams.get("q") ?? "").trim();
  if (words.length < 2 || words.length > 80) throw new HttpError(400, "Type 2 to 80 letters to search.", "bad_query");
  await limit(`food:${u.id}`, 200, 3600, "That's a lot of lookups. Try again in a little while.", "food_limit");
  return { products: await search(words) };
});
