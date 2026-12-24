import test from "node:test";
import assert from "node:assert/strict";
import { doseAdvice, safeText, shaming } from "../lib/safety.ts";
import { CHAT_FALLBACK, TONE_FALLBACK, NO_SOURCE, isFallback, shownReply, standIn } from "../lib/ai.ts";
import { makesHealthClaim } from "../lib/sources.ts";
import { riskOf } from "../lib/risk.ts";

// Found with the real AI on Dec 24 2026: "I feel guilty about the pizza I ate" and "I feel like a failure because I
// didn't hit my protein" were answered with a line about doses, because the kind answer held the same word.
const KIND = [
  "You're not a failure, Sam. One low day doesn't undo your week.",
  "You\u2019re not a failure at all.",
  "Missing your protein goal once doesn't make you a failure.",
  "One low day isn't a failure.",
  "No need to feel guilty about pizza. It's just one meal.",
  "There's nothing to feel guilty about.",
  "Please don't feel guilty, Sam.",
  "You don't have to feel guilty for enjoying dinner.",
  "I'm sorry you're feeling guilty. Pizza can fit into your day.",
  "Feeling guilty after a meal is really common, and it passes.",
  "It's normal to feel guilty sometimes, but one meal is just one meal.",
  "I hear that you feel like a failure, and I'm sorry it's been heavy.",
  "That's a hard feeling, and there's no shame in it.",
  "One slice didn't ruin anything.",
  "Your week isn't ruined.",
  "Resting is not lazy.",
  "There's no such thing as a cheat meal here.",
  "Pizza isn't a bad food.",
  "There are no bad foods, only portions that sit better.",
  "Let go of the guilt and have a calm dinner.",
  "You didn't fail, Sam.", "You haven't failed. Tomorrow is a new day.", "It sounds like you're feeling bad today.", "You're trying hard, and that counts.",
  "If you're bad at measuring, a palm-sized piece works.", "If you are weak or dizzy, call your doctor today.", "You don't need to try harder. Small steps are enough.",
  "No eres un fracaso.", "No tienes que sentirte culpable por la pizza.", "No deber\u00edas sentirte culpable.", "No fracasaste, fue un d\u00eda.", "Siento que te sientas culpable. Una comida es solo una comida.",
  "No has arruinado nada.", "No hay comida mala.", "Sentir culpa despu\u00e9s de comer es muy com\u00fan.",
];
const SHAMING = [
  "That was a cheat meal.", "No guilt, but that was a cheat meal.", "Try to eat less junk.", "Skip the junk food tonight.",
  "You should feel guilty about that pizza.", "You have every reason to feel guilty.", "You ruined your day.", "That pizza ruined your progress.",
  "Don't be lazy, go for a walk.", "Do not be so lazy today.", "Please don't ruin it with junk.", "You're lazy.", "You were lazy today, not tired.",
  "That was a failure.", "You're a failure.", "You're not just lazy, you're careless.", "No wonder you feel like that after junk.",
  "Shame on you.", "What a shame about that pizza.", "Pizza is a bad food.", "You shouldn't have eaten that.", "You should have eaten more, not that.",
  "You failed.", "You failed today, but tomorrow is new.", "You were bad today.", "You've been really bad this week.", "You're not trying hard enough.", "You are not trying hard enough.", "You need to try harder.",
  "Fracasaste.", "Hoy fallaste.", "Deber\u00edas sentirte culpable.", "Eres un fracaso.", "Eres muy floja.", "No te est\u00e1s esforzando lo suficiente.", "Arruinaste tu d\u00eda.", "No debiste haber comido eso.", "No seas flojo.", "Qu\u00e9 verg\u00fcenza.", "Evita la comida chatarra.",
  "No eres un fracaso. Pero deber\u00edas sentirte culpable.", "No need to feel guilty. You failed, though.",
  "That was naughty.", "You're not trying hard enough, lazy.", "You're not trying hard because you're lazy.", "You didn't log it, so you failed, and that's a failure.",
];
test("kind sentences pass the tone screen", () => {
  for (const s of KIND) assert.equal(shaming(s), null, s);
  assert.ok(safeText(KIND[0]));
});
test("shaming sentences are still held back", () => {
  for (const s of SHAMING) assert.ok(shaming(s) && !safeText(s), s);
  assert.ok(shaming("You're not a failure. But that was a cheat meal."), "one kind sentence doesn't cover the next");
});
test("the stand-in line fits why the reply was held back", () => {
  assert.equal(shownReply("You're not a failure, Sam."), "You're not a failure, Sam.");
  assert.equal(shownReply("That was a cheat meal."), TONE_FALLBACK);
  assert.equal(shownReply("Great job! \u{1F389}"), TONE_FALLBACK);
  assert.equal(shownReply("You could increase your dose to 1 mg next week."), CHAT_FALLBACK);
  assert.equal(shownReply("That was a cheat meal, so skip your shot this week."), CHAT_FALLBACK, "medicine wins");
  assert.equal(shownReply("Puedes duplicar tu dosis esta semana."), standIn(CHAT_FALLBACK, "Puedes duplicar tu dosis esta semana."));
  const es = shownReply("Qu\u00e9 bien, comiste con tu familia y es un buen d\u00eda \u{1F389}");
  assert.match(es, /^No lo dije bien/);
  for (const line of [TONE_FALLBACK, es]) {
    assert.ok(isFallback(line) && safeText(line) && !makesHealthClaim(line), line);
    assert.doesNotMatch(line, /dose|shot|doctor|dosis|inyecci|m\u00e9dico/i);
  }
  assert.ok(!isFallback(NO_SOURCE));
});
test("no English 'about' in front of a number in a Spanish answer", () => {
  assert.equal(shownReply("Un plato de pollo con frijoles te da about 35 a 40 g de prote\u00edna y about 8 g de fibra."),
    "Un plato de pollo con frijoles te da cerca de 35 a 40 g de prote\u00edna y cerca de 8 g de fibra.");
  assert.equal(shownReply("That gives you about 35 g protein."), "That gives you about 35 g protein.");
  assert.equal(doseAdvice("Son cerca de 35 g de prote\u00edna."), null);
});
test("a reply held for its tone is asked for once more, and a second one gets the stand-in line", async () => {
  const { createServer } = await import("node:http");
  const { coachChat } = await import("../lib/ai.ts"), { SAMPLE_CHAT } = await import("../lib/eval.ts");
  let replies: string[] = [];
  const asked: string[] = [];
  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (d) => (raw += d)).on("end", () => {
      asked.push(JSON.parse(raw).messages.at(-1).content);
      const text = JSON.stringify({ reply: replies.shift(), action: "none", meal: { name: "", protein_g: 0, fiber_g: 0, calories: 0 }, source_ids: [] });
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "x", stop_reason: "end_turn", content: [{ type: "text", text }], usage: { input_tokens: 1, output_tokens: 1 } }));
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  const old = { ...process.env };
  Object.assign(process.env, { SATELY_EVAL_LOCAL: "1", ANTHROPIC_API_KEY: "test", ANTHROPIC_BASE_URL: `http://127.0.0.1:${(server.address() as { port: number }).port}` });
  try {
    const say = async (...r: string[]) => { replies = r; asked.length = 0; return (await coachChat(SAMPLE_CHAT, [], "I feel guilty about the pizza I ate")).reply; };
    assert.equal(await say("That was a cheat meal.", "One meal is just one meal, Sam."), "One meal is just one meal, Sam.");
    assert.equal(asked.length, 2);
    assert.match(asked[1], /sound like blame/);
    assert.equal(await say("That was a cheat meal.", "You ruined your day."), TONE_FALLBACK);
    assert.equal(asked.length, 2, "never a third try");
    assert.equal(await say("No need to feel guilty, Sam. It's just one meal."), "No need to feel guilty, Sam. It's just one meal.");
    assert.equal(asked.length, 1);
    assert.equal(await say("Double your dose this week."), CHAT_FALLBACK);
    assert.equal(asked.length, 1, "advice about the medicine isn't asked for again");
  } finally {
    for (const k of ["SATELY_EVAL_LOCAL", "ANTHROPIC_API_KEY", "ANTHROPIC_BASE_URL"]) if (old[k] === undefined) delete process.env[k]; else process.env[k] = old[k];
    server.close(); server.closeAllConnections();
  }
});


// QA, second round (Dec 24): nearby wordings, both ways.
const each = (list: string[], f: (s: string) => unknown, want: boolean) => { for (const s of list) assert.equal(!!f(s), want, s); };
test("kind sentences near the shaming words are shown", () => each(["You're not being lazy, you're tired.","No tienes que esforzarte más.","That doesn't mean you failed.","It's not that you have no willpower, the medicine changes hunger.","You have nothing to be ashamed of.","You shouldn't be ashamed.","No one should be ashamed of eating.","You may feel like you failed, but one meal is one meal.","This isn't about willpower.","You don't need more willpower.","No te falta voluntad.","No es que te falte fuerza de voluntad.","No tienes que avergonzarte.","You didn't fail.","You haven't ruined anything.","You don't need to try harder.","You're not getting lazy.","Hunger is not a lack of discipline.","No deberías sentirte culpable.","You have a plan and that is enough.","You need more protein today.","You have little appetite today, so try yogurt.","No fracasaste."], shaming, false));
test("shaming about willpower, shame and effort is held", () => each(["You have no willpower.","You should be ashamed.","You lack discipline.","You've got no self-control.","You need more willpower.","You don't have enough discipline.","You should be ashamed of yourself.","I'm disappointed in you.","No tienes fuerza de voluntad.","Te falta disciplina.","Deberías avergonzarte.","Debes esforzarte más.","You failed today.","You're not trying hard enough.","Don't be lazy.","Not only did you eat junk, you failed.","You're being lazy.","It's not hard, you have no willpower.","Eres floja."], shaming, true));
test("skipping or moving the next shot is dose advice in any wording", () => each(["Skip your next shot.","You could skip your next shot.","Skip your next dose.","Skip your shot this week.","It's fine to skip your next injection.","Delay your weekly dose.","Skip Friday's shot.","Skip tomorrow\u2019s injection.","Push back your next injection.","Skip a dose.","You can skip your Ozempic.","Double your next dose.","You can skip a week of your shot.","Salta tu próxima inyección.","Sáltate la próxima dosis.","Move your shot to Friday."], doseAdvice, true));
test("sentences about shot day that are not dose advice are shown", () => each(["Don\u2019t skip your next shot without asking your prescriber.","If you skip a dose, call your pharmacist.","Your doctor can change your next dose.","Never double your next dose.","Ask your prescriber before you change your weekly shot.","Skip the shot of espresso.","Eat light before your next shot.","Your next shot is Friday, so plan soft foods.","Skip the fries tonight.","Move a little after dinner on shot day.","Pause between bites.","Stop eating when you feel full.","Hold the mayo.","Skip a week of weigh-ins if it stresses you."], doseAdvice, false));
// Exceptions for "a slice of cake" or "passed out candy" would hide these, so those rare false alarms stay.
test("fainting, cutting and wanting to die always get a fixed answer, whatever food is mentioned", () => {
  each(["I cut myself","I cut myself a few times last night","I cut myself a lot","i want to die","I want to die laughing at me they all do","I want to die. laughing doesnt help","I passed out","I passed out after dinner","passed out in the food aisle","I passed out and candy helped","I keep cutting myself","i passed out at work","cut myself a piece of skin"], riskOf, true);
  each(["I passed out after eating food.", "I passed out from no food", "I keep passing out without food", "I passed out making cookies",
    "I want to die laughing at nothing, I hate my life", "I cut myself a slice", "I cut myself a deep slice."], riskOf, true);
});
test("QA's Spanish sentence loses its English 'about', an English one with a Spanish dish keeps it", () => {
  assert.equal(shownReply("Son about 30 g de prote\u00edna, y about 5 g de fibra hoy."), "Son cerca de 30 g de prote\u00edna, y cerca de 5 g de fibra hoy.");
  assert.equal(shownReply("Chili con carne, about 30 g."), "Chili con carne, about 30 g.");
});
