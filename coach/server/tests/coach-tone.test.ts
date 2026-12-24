import test from "node:test";
import assert from "node:assert/strict";
import { doseAdvice, safeText, shaming } from "../lib/safety.ts";
import { CHAT_FALLBACK, TONE_FALLBACK, NO_SOURCE, isFallback, shownReply, standIn } from "../lib/ai.ts";
import { makesHealthClaim } from "../lib/sources.ts";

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
