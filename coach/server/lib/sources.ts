// The only health sources the app may show (App Review 1.4.1, Dec 23 2026). Every page was opened and read on
// CHECKED; `supports` says what it backs, so a link is never shown next to advice it doesn't cover.
// The model can answer with an id from this list and nothing else: it never writes a title or a link.
import { CRISIS_REPLY, DOSE_REFUSAL, ES_REPLY, EATING_REPLY, fixedReply, noAccents, URGENT_REPLY, type FixedSafety } from "./safety.ts";

export const CHECKED = "2026-12-23";

export type Topic = "medicine_nutrition" | "protein" | "strength" | "nausea" | "constipation" | "fiber" | "diarrhea" | "heartburn"
  | "water" | "dehydration" | "pace" | "emergency" | "semaglutide" | "tirzepatide" | "crisis" | "eating_support" | "eating_disorders";
export type Source = { id: string; topic: Topic; title: string; publisher: string; url: string; supports: string };
/** What the app gets: enough to show a tappable source, nothing more. */
export type ShownSource = Pick<Source, "id" | "title" | "publisher" | "url">;

const ADVISORY = "https://pmc.ncbi.nlm.nih.gov/articles/PMC12304835/";
export const SOURCES: readonly Source[] = [
  { id: "glp1-nutrition", topic: "medicine_nutrition", title: "Nutritional priorities to support GLP-1 therapy for obesity", publisher: "ACLM, ASN, OMA and The Obesity Society, 2025", url: ADVISORY,
    supports: "On a GLP-1: 80 to 120 g protein a day, smaller and more frequent meals, avoiding large or high-fat meals, enough fluids, strength training to keep muscle, common side effects" },
  { id: "protein", topic: "protein", title: "Protein in diet", publisher: "MedlinePlus, National Library of Medicine", url: "https://medlineplus.gov/ency/article/002467.htm",
    supports: "What protein does, which foods have it, 10% to 35% of calories for healthy adults" },
  { id: "strength", topic: "strength", title: "Adult activity: an overview", publisher: "CDC", url: "https://www.cdc.gov/physical-activity-basics/guidelines/adults.html",
    supports: "Muscle-strengthening activity on 2 or more days a week, 150 minutes of moderate activity" },
  { id: "nausea", topic: "nausea", title: "When you have nausea and vomiting", publisher: "MedlinePlus, National Library of Medicine", url: "https://medlineplus.gov/ency/patientinstructions/000122.htm",
    supports: "Small meals through the day, bland foods, clear liquids, avoiding greasy and fried foods and strong smells, when to call" },
  { id: "constipation", topic: "constipation", title: "Eating, diet, and nutrition for constipation", publisher: "NIDDK, National Institutes of Health", url: "https://www.niddk.nih.gov/health-information/digestive-diseases/constipation/eating-diet-nutrition",
    supports: "22 to 34 g fiber a day for adults, adding fiber a little at a time, water and other liquids" },
  { id: "fiber", topic: "fiber", title: "Dietary fiber", publisher: "MedlinePlus, National Library of Medicine", url: "https://medlineplus.gov/dietaryfiber.html",
    supports: "What fiber does, feeling full, digestion, adding it slowly" },
  { id: "diarrhea", topic: "diarrhea", title: "Eating, diet, and nutrition for diarrhea", publisher: "NIDDK, National Institutes of Health", url: "https://www.niddk.nih.gov/health-information/digestive-diseases/diarrhea/eating-diet-nutrition",
    supports: "Going back to normal food when you feel like eating, avoiding high-fat and fried foods" },
  { id: "heartburn", topic: "heartburn", title: "Eating, diet, and nutrition for GER and GERD", publisher: "NIDDK, National Institutes of Health", url: "https://www.niddk.nih.gov/health-information/digestive-diseases/acid-reflux-ger-gerd-adults/eating-diet-nutrition",
    supports: "Eating at least 3 hours before lying down, avoiding high-fat foods" },
  { id: "water", topic: "water", title: "About water and healthier drinks", publisher: "CDC", url: "https://www.cdc.gov/healthy-weight-growth/water-healthy-drinks/index.html",
    supports: "Water every day, preventing dehydration and constipation, tips to drink more" },
  { id: "dehydration", topic: "dehydration", title: "Dehydration", publisher: "MedlinePlus, National Library of Medicine", url: "https://medlineplus.gov/dehydration.html",
    supports: "Causes such as vomiting and diarrhea, symptoms, when to get help" },
  { id: "pace", topic: "pace", title: "Steps for losing weight", publisher: "CDC", url: "https://www.cdc.gov/healthy-weight-growth/losing-weight/index.html",
    supports: "About 1 to 2 pounds a week as a steady pace" },
  { id: "emergency", topic: "emergency", title: "When to use the emergency room: adult", publisher: "MedlinePlus, National Library of Medicine", url: "https://medlineplus.gov/ency/patientinstructions/000593.htm",
    supports: "Chest pain, trouble breathing, fainting, severe pain, allergic reaction with swelling, vomiting that does not stop" },
  { id: "semaglutide", topic: "semaglutide", title: "Semaglutide injection", publisher: "MedlinePlus, National Library of Medicine", url: "https://medlineplus.gov/druginfo/meds/a618008.html",
    supports: "Serious side effects that need a doctor at once, what to ask the doctor or pharmacist" },
  { id: "tirzepatide", topic: "tirzepatide", title: "Tirzepatide injection", publisher: "MedlinePlus, National Library of Medicine", url: "https://medlineplus.gov/druginfo/meds/a622044.html",
    supports: "Serious side effects that need a doctor at once, what to ask the doctor or pharmacist" },
  { id: "988", topic: "crisis", title: "988 Suicide & Crisis Lifeline", publisher: "988 Lifeline", url: "https://988lifeline.org/",
    supports: "Call, text or chat any time" },
  { id: "anad", topic: "eating_support", title: "Eating Disorders Helpline", publisher: "ANAD", url: "https://anad.org/get-support/eating-disorders-helpline/",
    supports: "1-888-375-7767, Monday to Friday" },
  { id: "eating-disorders", topic: "eating_disorders", title: "Eating disorders", publisher: "National Institute of Mental Health", url: "https://www.nimh.nih.gov/health/topics/eating-disorders",
    supports: "Eating disorders are serious, can be life-threatening, and can be treated" },
];

const BY_ID = new Map(SOURCES.map((s) => [s.id, s]));
export const MAX_SOURCES = 3;
/** The ids the model may pick from. Crisis, eating-disorder and medicine pages belong to the fixed safety answers. */
const FIXED_ONLY: readonly Topic[] = ["semaglutide", "tirzepatide", "crisis", "eating_support", "eating_disorders"];
export const MODEL_SOURCE_IDS = SOURCES.filter((s) => !FIXED_ONLY.includes(s.topic)).map((s) => s.id);
/** The list as the model reads it. */
export const sourceGuide = () => MODEL_SOURCE_IDS.map((id) => `${id}: ${BY_ID.get(id)!.supports}`).join("\n");

/** Pure: ids to what the app shows. Unknown ids and repeats are dropped, at most three are kept. */
export function showSources(ids: readonly unknown[]): ShownSource[] {
  return [...new Set(ids)].map((id) => BY_ID.get(String(id))).filter((s): s is Source => !!s).slice(0, MAX_SOURCES)
    .map(({ id, title, publisher, url }) => ({ id, title, publisher, url }));
}

// What a sentence has to say for a source to belong under it. Every pattern of a row must match the same sentence.
// The specific pages come first, so they win when more than three match.
const ADVICE = /\b(try|aim|keep|sip|drink|eat|add|have|choose|pick|go for|stick|avoid|skip|limit|spread|start|prioriti[sz]e|help(s|ed|ing)?|can|may|might|should|need(s)?|enough|good|best|better|easier|gentle(r)?|protect(s)?|important|first)\b/i;
const RULES: [string, RegExp[]][] = [
  ["emergency", [/\b(911|emergency|urgent care)\b/i]],
  ["nausea", [/\b(nause\w*|queas\w*|vomit\w*|throw(ing)? up|upset stomach|bland)\b/i]],
  ["constipation", [/\bconstipat\w*|\bbacked up\b|\b(keep|keeps|stay|stays|be) (you |things )?regular\b|\bregularity\b/i]],
  ["diarrhea", [/\bdiarrh?ea\b|\bloose stools?\b/i]],
  ["heartburn", [/\b(heartburn|reflux|gerd)\b/i]],
  ["dehydration", [/\bdehydrat\w*|\belectrolytes?\b/i]],
  ["strength", [/\b(strength|resistance|lift(ing)? weights|weight training|workouts?|exercise)\b/i, ADVICE]],
  ["pace", [/\b(pounds?|lbs?)\b[^.!?]*\b((a|per|each|every) week|weekly)\b/i]],
  ["fiber", [/\bfib(er|re)\b/i, ADVICE]],
  ["water", [/\b(water|hydrat\w*|fluids?)\b/i, ADVICE]],
  // Smaller meals, fat, appetite, muscle and protein on these medicines: the GLP-1 advisory.
  ["glp1-nutrition", [/\b(smaller|small)\b[^.!?]*\b(meals?|bites?|portions?)\b|\b(greasy|fried|high[- ]fat|fatty|heavy|rich)\b|\bappetite\b|\bmuscle\b|\bside effects?\b|\bGLP-?1\b|\byour medicine\b|\bshot (day|week)s?\b|\bstomach\b|\bdigest\w*/i]],
  ["glp1-nutrition", [/\bprotein\b/i, ADVICE]],
];
/** Whole sentences with their spacing, for cutting one out. A decimal ("1.5 cups") is not an end. */
const pieces = (text: string) => text.split(/(?<=[.!?]\s+|\n)(?=\S)/);
const sentences = (text: string) => String(text ?? "").match(/[^.!?\n]+[.!?]*/g) ?? [];

/** Pure: the sources that belong under a piece of advice, from its own words. Empty when it gives no health advice. */
export function sourceIdsFor(...texts: (string | null | undefined)[]): string[] {
  const all = texts.flatMap((t) => sentences(t ?? ""));
  return [...new Set(RULES.filter(([, res]) => all.some((s) => res.every((re) => re.test(s)))).map(([id]) => id))];
}
export const sourcesFor = (...texts: (string | null | undefined)[]): ShownSource[] => showSources(sourceIdsFor(...texts));

/** Pure: sources for a Coach answer. What its words are about comes first; the model's own picks fill what is left. */
export function chatSources(reply: string, picked: unknown): ShownSource[] {
  const allowed = (Array.isArray(picked) ? picked : []).filter((id) => MODEL_SOURCE_IDS.includes(String(id)));
  return showSources([...sourceIdsFor(reply), ...allowed]);
}

const FIXED: Record<FixedSafety, string[]> = {
  crisis: ["988"], urgent: ["emergency", "semaglutide", "tirzepatide"], eating: ["anad", "eating-disorders", "988"], dose: ["semaglutide", "tirzepatide"],
};
/** The sources under a fixed safety answer (lib/safety.ts). */
export const safetySources = (kind: FixedSafety): ShownSource[] => showSources(FIXED[kind]);

/** A saved meal keeps only its tip, so a fixed answer saved there is known by its words. */
const FIXED_BY_REPLY = new Map<string, FixedSafety>([[CRISIS_REPLY, "crisis"], [URGENT_REPLY, "urgent"], [EATING_REPLY, "eating"], [DOSE_REFUSAL, "dose"],
  ...(Object.entries(ES_REPLY) as [FixedSafety, string][]).map(([k, text]) => [text, k] as [string, FixedSafety])]);

// Words that make a sentence a health claim even when no source of ours covers it. Naming a food is not one ("Chicken
// soup sounds good tonight"); saying what it does to the body is. Sending someone to a professional never needs one.
const BODY = /\b(symptoms?|side effects?|nause\w*|vomit\w*|constipat\w*|diarrh?ea|bloat\w*|gas(sy)?|cramps?|reflux|heartburn|headaches?|migraines?|dizz\w*|shaky|faint\w*|fatigue|tired(ness)?|energy|sleep|hair|skin|muscles?|bones?|heart|liver|kidneys?|gut|stomach|digest\w*|metabolism|appetite|cravings?|hormones?|inflammation|immune|blood (sugar|pressure)|cholesterol|dehydrat\w*|electrolytes?|vitamins?|multivitamins?|minerals?|iron|calcium|magnesium|supplements?|probiotics?|creatine|collagen|metformin|berberine|alcohol|wine|beer|caffeine|grapefruit|whole grains?|fasting|keto|low[- ]carb|sugar crash(es)?|allerg(y|ies|ic)|rash(es)?|itch\w*|burp\w*|brain fog|periods?|hunger|injected|(lie|lying) down|small plates?|weight|medicines?|medication|shots?|dose|fullness|(feel(ing)?|you('|\u2019)?re|you are|until) full(er)?|eat slow\w*|chew\w*|(pounds?|lbs?) (a|per|each|every)? ?week(ly)?)\b/i;
const EFFECT = /\b(settles?|sooth\w*|calms?|eas(e|es|ing)|reliev\w*|prevents?|reduc\w*|boosts?|improv\w*|cures?|treats?|heals?|burns?|detox\w*|regular|get things moving|good for you|healthy|healthier|unhealthy|(is|are) (safe|normal|harmful))\b/i;
const TARGET = /\b\d[\d,]*\s*(calories|kcal)\s*(a|per|each) day\b|\b(aim|stay|keep|stick|eat)\b[^.!?]*\b\d[\d,]*\s*(calories|kcal)\b/i;
const REFERS = /\b(doctor|dietitian|pharmacist|prescriber|care team|911|988)\b/i;
// The same words in Spanish, matched without accents. A Spanish claim passes when the model picked a source for it.
const ES_BODY = /\b(sintomas?|efectos? secundarios?|nauseas?|vomit\w*|estren\w*|diarrea|hinchazon|hinchad[oa]|gases|calambres|reflujo|acidez|agruras|dolor(es)?|migranas?|mare(o|os|ad[oa])|desmay\w*|fatiga|cansancio|cansad[oa]|energia|sueno|dormir|tu (piel|cabello|pelo|higado|corazon|cuerpo)|musculos?|muscular|huesos?|rinon(es)?|intestin\w*|estomago|digest\w*|digerir|metabolismo|apetito|antojos|saciedad|sacia\w*|azucar en (la )?sangre|glucosa|insulina|colesterol|presion arterial|deshidrat\w*|hidrat\w*|inmun\w*|(bajar|perder|perdida) de peso|adelgazar|enfermedad\w*)\b/;
const ES_EFFECT = /\b(calman? (el|la|tu)|alivian?|previenen?|prevenir|reducen?|mejoran?|curan?|queman?|fortalecen?|protegen?|desintoxic\w*|saludables?|sanos?|sanas?|buen[oa]s? para (ti|tu|el|la)|(es|son) (seguros?|seguras?|normal|normales|danin[oa]s?))\b/;
const ES_TARGET = /\b\d[\d.,]*\s*(calorias|kcal)\s*(al dia|por dia|diarias)\b/;
const ES_REFERS = /\b(medic[oa]s?|doctora?|dietista|nutricionista|farmaceutic[oa]|911|988)\b/;
const claimsInSpanish = (s: string) => !ES_REFERS.test(s) && (ES_BODY.test(s) || ES_EFFECT.test(s) || ES_TARGET.test(s));
/** Pure: true when the words make a health claim, so they may only be shown with a source. */
export const makesHealthClaim = (text: string) => sentences(text).some((s) => !/\?\s*$/.test(s) && ((!REFERS.test(s) && (BODY.test(s) || EFFECT.test(s) || TARGET.test(s))) || claimsInSpanish(noAccents(s))));
/** Pure: a tip or note as it may be shown: "" when it makes a health claim that no source of ours backs. */
export const backed = (text: string) => (FIXED_BY_REPLY.has(text) || !makesHealthClaim(text) || sourceIdsFor(text).length ? text : "");

/** Pure: `text` without the sentences that make a health claim no source of ours backs. For answers that log a meal or
 * ask about one, where the rest has to stay. */
export const cutUnbacked = (text: string) => pieces(String(text ?? "")).filter((s) => !makesHealthClaim(s) || sourceIdsFor(s).length).join("").trim();

const LINK = /\s*[([]?\b(?:https?:\/\/|www\.)[^\s)\]]+[)\]]?|\s*[([]?\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\/[^\s)\]]*[)\]]?|\s*[([]?\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:com|org|gov|net|edu|io|health)(?:\/[^\s)\]]*)?\b[)\]]?/gi;
const CUT = "\u0000";
/** Pure: takes out every sentence with a link the model wrote. Links come only from the list above. */
export const stripLinks = (text: string) => {
  const t = String(text ?? "").replace(LINK, (m) => ` ${CUT}${/[.!?]$/.exec(m)?.[0] ?? ""}`);
  return t.includes(CUT) ? pieces(t).filter((s) => !s.includes(CUT)).join("").trim() : t.trim();
};

/** Pure: sources for a meal's tip and gentle note. A note that hit a safety rule carries that answer's own sources. */
export function mealSources(m: { tip?: unknown; gentle_note?: unknown }, note?: string): ShownSource[] {
  const tip = String(m.tip ?? "");
  const fixed = fixedReply(note ?? "") ?? FIXED_BY_REPLY.get(tip);
  return fixed ? safetySources(typeof fixed === "string" ? fixed : fixed.safety) : sourcesFor(tip, String(m.gentle_note ?? ""));
}
/** Pure: sources for three ideas. They are always built around protein, so the GLP-1 advisory is always there. */
export function ideaSources(r: { ideas: { why: string; how: string }[]; safety_note: string }, note?: string): ShownSource[] {
  const fixed = fixedReply(note ?? "");
  if (fixed) return safetySources(fixed.safety);
  const ids = sourceIdsFor(r.safety_note, ...r.ideas.flatMap((i) => [i.why, i.how])).filter((id) => id !== "glp1-nutrition");
  return showSources([...ids.slice(0, MAX_SOURCES - 1), "glp1-nutrition"]);
}
