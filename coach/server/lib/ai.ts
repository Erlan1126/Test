import Anthropic from "@anthropic-ai/sdk";

export const MODEL = "claude-opus-5-5";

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
export async function analyzeMeal(input: { imageJpegBase64?: string; text?: string }): Promise<MealResult> {
  const content: Anthropic.ContentBlockParam[] = [];
  if (input.imageJpegBase64) content.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: input.imageJpegBase64 } });
  content.push({ type: "text", text: `Estimate this meal's portion and its protein (g), fiber (g) and calories, as eaten.${input.text ? `\nThe user says: <note>${input.text}</note>` : ""}\nUse typical US portions when unsure. Round protein and fiber to whole grams.` });
  const res = await claude().messages.create({
    model: MODEL, max_tokens: 2000, system: SAFETY,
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
export async function mealIdeas(ctx: { proteinLeft: number; fiberLeft: number; symptoms: Record<string, number>; note?: string }): Promise<Idea[]> {
  const feel = Object.entries(ctx.symptoms).map(([k, v]) => `${k} (${["", "mild", "moderate", "bad"][v]})`).join(", ") || "none logged";
  const res = await claude().messages.create({
    model: MODEL, max_tokens: 3000, system: SAFETY,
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
