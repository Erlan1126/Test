import Anthropic from "@anthropic-ai/sdk";
import { q } from "./db.ts";
import { HttpError } from "./errors.ts";

// AI_MODEL lets us switch models without a code change once the coach evaluation (eval/) shows another one
// holds quality. Default stays the most accurate model.
export const MODEL = process.env.AI_MODEL || "claude-opus-5-5";

// US dollars per million tokens (input, output). Used only to estimate spend for limits and alerts.
const PRICE: Record<string, [number, number]> = {
  "claude-opus-5-5": [4, 20], "claude-sonnet-5-5": [2, 10], "claude-haiku-5-5": [0.1, 0.5],
};
export const costUsd = (model: string, inTok: number, outTok: number) => {
  const [i, o] = PRICE[model] ?? [4, 20];
  return (inTok * i + outTok * o) / 1e6;
};

// Spend guard: past this many dollars of AI in one UTC day the AI pauses for everyone, so a bug or abuse
// can't run up a bill. Kept well inside the $200/month API credit.
const DAILY_BUDGET = () => Number(process.env.AI_DAILY_BUDGET_USD || 15);
export async function spentToday(): Promise<number> {
  const [r] = await q<{ usd: number }>("select coalesce(sum(cost_usd), 0)::float as usd from ai_calls where created_at >= date_trunc('day', now())");
  return r?.usd ?? 0;
}

/** Runs one AI request and records its tokens, cost, time and outcome (never the content). */
async function call(kind: string, userId: string | undefined, params: Anthropic.MessageCreateParamsNonStreaming): Promise<Anthropic.Message> {
  // The local eval script (scripts/eval.ts) has no database; everywhere else the cap always applies.
  if (process.env.SATELY_EVAL_LOCAL !== "1" && (await spentToday()) >= DAILY_BUDGET()) {
    console.error(`AI daily budget reached ($${DAILY_BUDGET()}); refusing ${kind}`);
    throw new HttpError(503, "The coach is taking a short break. Please try again in a little while.");
  }
  const t0 = Date.now();
  const model = String(params.model);
  try {
    const res = await claude().messages.create(params);
    const inTok = res.usage?.input_tokens ?? 0, outTok = res.usage?.output_tokens ?? 0;
    await record(kind, userId, model, inTok, outTok, Date.now() - t0, res.stop_reason === "refusal" ? "refusal" : "");
    return res;
  } catch (e) {
    await record(kind, userId, model, 0, 0, Date.now() - t0, e instanceof Error ? e.constructor.name + ": " + e.message : "error");
    throw e;
  }
}
async function record(kind: string, userId: string | undefined, model: string, inTok: number, outTok: number, ms: number, error: string) {
  if (process.env.SATELY_EVAL_LOCAL === "1") return;
  try {
    await q("insert into ai_calls (user_id, kind, model, input_tokens, output_tokens, cost_usd, ms, ok, error) values ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
      [userId ?? null, kind, model, inTok, outTok, costUsd(model, inTok, outTok), ms, !error, error.slice(0, 200)]);
  } catch (e) { console.error("ai_calls insert failed", e); }
}

let _client: Anthropic | null = null;
export function claude() {
  if (!_client) _client = new Anthropic(); // reads ANTHROPIC_API_KEY (and ANTHROPIC_BASE_URL in tests)
  return _client;
}

function json<T>(res: Anthropic.Message): T {
  if (res.stop_reason === "refusal") throw new Error("The AI declined this request.");
  const block = res.content.find((b) => b.type === "text");
  if (!block || block.type !== "text") throw new Error("No text in AI response.");
  return JSON.parse(block.text) as T;
}

const SAFETY = `You are a friendly food coach inside an app for people taking GLP-1 medicines (Ozempic, Wegovy, Mounjaro, Zepbound and similar).
Hard rules:
- You are not a doctor. Never give advice on doses, injection timing, stopping or switching medicine, or diagnosing symptoms.
- If something sounds serious (severe or lasting stomach pain, vomiting that won't stop, signs of dehydration, an allergic reaction), say to contact their doctor or call 911 for an emergency.
- Food guidance stays general and widely accepted: enough protein to protect muscle, fiber and water for constipation, smaller meals and bland foods when nauseous, less greasy and fried food.
- Be warm and brief. No shaming about food or weight.`;

export type MealResult = { name: string; protein_g: number; fiber_g: number; calories: number; tip: string; is_food: boolean; gentle: boolean; gentle_note: string };

const MEAL_SCHEMA = {
  type: "object",
  properties: {
    is_food: { type: "boolean", description: "false if the photo or text is not food or drink" },
    name: { type: "string", description: "Short name, e.g. 'Grilled chicken salad'" },
    protein_g: { type: "number" }, fiber_g: { type: "number" }, calories: { type: "number" },
    tip: { type: "string", description: "One short, practical sentence for someone on a GLP-1, e.g. how to add protein" },
    gentle: { type: "boolean", description: "true if this meal is usually easy on a GLP-1 stomach: a modest portion, not greasy or deep-fried, not very rich, sugary or spicy" },
    gentle_note: { type: "string", description: "If gentle is false: one short sentence naming what may sit heavy (e.g. 'Fried and large, which can bring on nausea on these medicines') and a gentler swap. If true: empty string" },
  },
  required: ["is_food", "name", "protein_g", "fiber_g", "calories", "tip", "gentle", "gentle_note"],
  additionalProperties: false,
} as const;

/** Estimates protein, fiber and calories from a meal photo (JPEG base64) and/or a description. */
export async function analyzeMeal(input: { imageJpegBase64?: string; text?: string }, userId?: string, model = MODEL): Promise<MealResult> {
  const content: Anthropic.ContentBlockParam[] = [];
  if (input.imageJpegBase64) content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: input.imageJpegBase64 } });
  content.push({ type: "text", text: `Estimate this meal's portion and its protein (g), fiber (g) and calories, as eaten.${input.text ? `\nThe user says: <note>${input.text}</note>` : ""}\nUse typical US portions when unsure. Round protein and fiber to whole grams.` });
  const res = await call(input.imageJpegBase64 ? "meal_photo" : "meal_text", userId, {
    model, max_tokens: 2000, system: SAFETY,
    output_config: { effort: "low", format: { type: "json_schema", schema: MEAL_SCHEMA } },
    messages: [{ role: "user", content }],
  } as Anthropic.MessageCreateParamsNonStreaming);
  const r = json<MealResult>(res);
  const clamp = (n: number, max: number) => Math.min(max, Math.max(0, Math.round(Number(n) || 0)));
  return { ...r, protein_g: clamp(r.protein_g, 300), fiber_g: clamp(r.fiber_g, 100), calories: clamp(r.calories, 5000),
    gentle: r.gentle !== false, gentle_note: r.gentle === false ? String(r.gentle_note || "").slice(0, 200) : "" };
}

export type Idea = { name: string; why: string; protein_g: number; fiber_g: number; how: string };

/** Three meal or snack ideas that fit what is left of today's goals and how the user feels. */
export async function mealIdeas(ctx: { proteinLeft: number; fiberLeft: number; symptoms: Record<string, number>; note?: string }, userId?: string, model = MODEL): Promise<Idea[]> {
  const feel = Object.entries(ctx.symptoms).map(([k, v]) => `${k} (${["", "mild", "moderate", "bad"][v]})`).join(", ") || "none logged";
  const res = await call("ideas", userId, {
    model, max_tokens: 3000, system: SAFETY,
    output_config: { effort: "low", format: { type: "json_schema", schema: {
      type: "object", properties: { ideas: { type: "array", items: { type: "object", properties: {
        name: { type: "string" }, why: { type: "string", description: "One sentence: why it fits today" },
        protein_g: { type: "number" }, fiber_g: { type: "number" },
        how: { type: "string", description: "How to make or buy it in 1-2 sentences" },
      }, required: ["name", "why", "protein_g", "fiber_g", "how"], additionalProperties: false } } },
      required: ["ideas"], additionalProperties: false,
    } } },
    messages: [{ role: "user", content: `Suggest exactly 3 small meals or snacks for right now.
Protein still needed today: ${Math.max(0, Math.round(ctx.proteinLeft))} g. Fiber still needed: ${Math.max(0, Math.round(ctx.fiberLeft))} g.
Side effects today: ${feel}.${ctx.note ? `\nThe user adds: <note>${ctx.note}</note>` : ""}
Keep portions small (appetite is low on these medicines), easy, and from a normal US grocery store.` }],
  } as Anthropic.MessageCreateParamsNonStreaming);
  return json<{ ideas: Idea[] }>(res).ideas.slice(0, 3);
}
