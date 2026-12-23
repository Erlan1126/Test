// Health sources (App Review 1.4.1): every link comes from one checked list, under the advice it backs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { backed, chatSources, cutUnbacked, makesHealthClaim, ideaSources, MAX_SOURCES, mealSources, MODEL_SOURCE_IDS, safetySources, showSources, sourcesFor, SOURCES, stripLinks } from "../lib/sources.ts";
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
  assert.equal(stripLinks("Sip water. See https://a.example.com/x?y=1 for more."), "Sip water.");
  assert.equal(stripLinks("Read (www.fake.org/page) or cdc.gov/water."), "");
  for (const t of ["Aim for 1.5 cups, about 30 g.", "Eat slowly.Then rest.", "Try eggs, e.g. two."]) assert.equal(stripLinks(t), t);
});

test("a health claim with no source is caught; naming food, a question or a referral is not", () => {
  // QA's list (Dec 23). Each either has a source by its words or is held back.
  for (const t of ["Eat slowly and stop when you're full.", "Ginger tea and saltines settle things.", "Alcohol can hit harder on this medicine.", "Aim for 1,500 calories today.",
    "A slow walk eases bloating.", "Prunes get things moving.", "Beans keep you regular.", "Losing a pound or two weekly is steady.", "Headaches usually mean you're low on fluids.",
    "Low blood sugar can make you shaky.", "Hair thinning happens with fast weight loss.", "A multivitamin covers gaps."])
    assert.ok(makesHealthClaim(t) || sourcesFor(t).length, t);
  assert.deepEqual(ids(sourcesFor("Beans keep you regular.")), ["constipation"]);
  assert.deepEqual(ids(sourcesFor("Losing a pound or two weekly is steady.")), ["pace"]);
  assert.equal(backed("A multivitamin covers gaps."), "");
  for (const t of ["Chicken soup sounds good tonight.", "How is your stomach today?", "That's one for your doctor or a dietitian.", "Side effects are one for your prescriber.", "Greek yogurt or a protein shake would close a good part of it.", "Add a side of greens for fiber."])
    assert.equal(backed(t), t);
  for (const t of [CRISIS_REPLY, DOSE_REFUSAL, EATING_REPLY, URGENT_REPLY]) assert.equal(backed(t), t);
});

test("a link takes its whole sentence with it", () => {
  assert.equal(stripLinks("Sip water. Read bit.ly/abc first. Rest."), "Sip water. Rest.");
  assert.equal(stripLinks("Sip water. See healthline.com/nausea now."), "Sip water.");
  assert.equal(stripLinks("Eat and/or drink, 1/2 cup."), "Eat and/or drink, 1/2 cup.");
});

test("QA's second list is held back, and only the unbacked sentence is cut", () => {
  for (const t of ["Wine hits harder now.", "Fasting works well with this.", "Keto is a good match.", "Creatine is worth adding.", "Collagen counts too.", "Whole grains are the way to go.", "Skip grapefruit.",
    "A rash can show up.", "Use small plates.", "That is safe.", "Feeling cold is normal.", "Don't lie down after dinner.", "Snacks stop a sugar crash."]) assert.equal(backed(t), "", t);
  for (const t of ["Salmon is better with lemon.", "Eggs and toast work for breakfast.", "Tacos tonight? Add beans."]) assert.equal(backed(t), t);
  assert.equal(cutUnbacked("I logged your eggs. Eggs stop hair loss."), "I logged your eggs.");
  assert.equal(cutUnbacked("Add fiber a little at a time. Collagen helps too."), "Add fiber a little at a time.");
});

test("a decimal never splits a sentence that is cut", () => {
  assert.equal(cutUnbacked("I logged 1.5 cups. That is 2.5 servings and it boosts energy. Nice."), "I logged 1.5 cups. Nice.");
  assert.equal(stripLinks("Have 1.5 cups. See 2.5 tips at bit.ly/abc now. Rest."), "Have 1.5 cups. Rest.");
});
