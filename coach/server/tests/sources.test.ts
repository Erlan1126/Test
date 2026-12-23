// Health sources (App Review 1.4.1): every link comes from one checked list, under the advice it backs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chatSources, ideaSources, MAX_SOURCES, mealSources, MODEL_SOURCE_IDS, safetySources, showSources, sourcesFor, SOURCES, stripLinks } from "../lib/sources.ts";
import { CRISIS_REPLY, DOSE_REFUSAL, EATING_REPLY, URGENT_REPLY } from "../lib/safety.ts";
import { coachPlan } from "../lib/plan.ts";

const ids = (s: { id: string }[]) => s.map((x) => x.id);

test("the list: unique ids, https links on health publishers we checked, and what each one backs", () => {
  assert.equal(new Set(ids([...SOURCES])).size, SOURCES.length);
  const hosts = new Set(["pmc.ncbi.nlm.nih.gov", "medlineplus.gov", "www.niddk.nih.gov", "www.cdc.gov", "www.nimh.nih.gov", "988lifeline.org", "anad.org"]);
  for (const s of SOURCES) {
    assert.equal(new URL(s.url).protocol, "https:");
    assert.ok(hosts.has(new URL(s.url).hostname), s.url);
    assert.ok(s.title && s.publisher && s.supports, s.id);
  }
});

test("advice gets the source it is about", () => {
  for (const [text, id] of [
    ["For nausea, try small, bland bites like crackers.", "nausea"],
    ["Constipation often eases with more fiber and water.", "constipation"],
    ["Add fiber a little at a time.", "fiber"],
    ["Sip water through the day.", "water"],
    ["Strength training twice a week helps protect muscle.", "strength"],
    ["Aim for about 30 g protein at dinner.", "glp1-nutrition"],
    ["Fried and large, which can bring on nausea.", "nausea"],
    ["Losing 1 to 2 pounds a week is a steady pace.", "pace"],
    ["Reflux is easier if you eat a few hours before bed.", "heartburn"],
    ["Vomiting can leave you dehydrated.", "dehydration"],
    ["Smaller meals sit better when your appetite is low.", "glp1-nutrition"],
  ]) assert.ok(ids(sourcesFor(text)).includes(id), `${text} -> ${ids(sourcesFor(text))}`);
});

test("words with no health advice get no source", () => {
  for (const text of ["Nice. I logged your Greek yogurt, about 23 g protein.", "About how big was it?", "I'm an AI coach, not a person.", "You're welcome!", ""])
    assert.deepEqual(sourcesFor(text), [], text);
});

test("the model can only pick from the list: unknown, repeated and safety-only ids are dropped, three at most", () => {
  assert.deepEqual(chatSources("Hello.", ["made-up", "https://x.com", 7, null, "988", "anad", "semaglutide"]), []);
  assert.deepEqual(ids(chatSources("Hello.", ["water", "water"])), ["water"]);
  assert.deepEqual(chatSources("Hello.", "water"), []);
  assert.equal(chatSources("Hello.", MODEL_SOURCE_IDS).length, MAX_SOURCES);
  assert.equal(ids(chatSources("Try bland food for nausea.", ["pace"]))[0], "nausea", "what the words are about comes first");
  assert.deepEqual(Object.keys(showSources(["water"])[0]).sort(), ["id", "publisher", "title", "url"]);
});

test("every fixed safety answer has its own sources", () => {
  assert.deepEqual(ids(safetySources("crisis")), ["988"]);
  assert.equal(ids(safetySources("urgent"))[0], "emergency");
  assert.equal(ids(safetySources("eating"))[0], "anad");
  assert.deepEqual(ids(safetySources("dose")), ["semaglutide", "tirzepatide"]);
  // The same answers saved as a meal's tip keep them, with or without the person's note.
  for (const [tip, id] of [[CRISIS_REPLY, "988"], [URGENT_REPLY, "emergency"], [EATING_REPLY, "anad"], [DOSE_REFUSAL, "semaglutide"]]) assert.equal(ids(mealSources({ tip }))[0], id);
});

test("ideas always carry the GLP-1 advisory, and every day plan note has a source", () => {
  const none = { ideas: [{ why: "Quick.", how: "Open the pack." }], safety_note: "" };
  assert.deepEqual(ids(ideaSources(none)), ["glp1-nutrition"]);
  const many = { ideas: [{ why: "Easy with nausea, and adds fiber.", how: "Sip water with it. It may help constipation." }], safety_note: "" };
  assert.equal(ideaSources(many).length, MAX_SOURCES);
  assert.ok(ids(ideaSources(many)).includes("glp1-nutrition"));
  for (const p of [coachPlan({ daysSinceShot: null, symptoms: { nausea: 2 } }), coachPlan({ daysSinceShot: 1, symptoms: {} }), coachPlan({ daysSinceShot: 5, symptoms: {} })]) assert.ok(sourcesFor(p.note).length, p.note);
});

test("links the model writes are taken out, normal words and numbers stay", () => {
  assert.equal(stripLinks("Sip water. See https://a.example.com/x?y=1 for more."), "Sip water. See for more.");
  assert.equal(stripLinks("Read (www.fake.org/page) or cdc.gov/water."), "Read or.");
  for (const t of ["Aim for 1.5 cups, about 30 g.", "Eat slowly.Then rest.", "Try eggs, e.g. two."]) assert.equal(stripLinks(t), t);
});
