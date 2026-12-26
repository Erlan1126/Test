// Coach's fixed safety answers: clear cases that must never come back (QA, Dec 24 2026, lesson: "Dinner under 500
// calories?" got the eating disorder answer, and Spanish had no fixed answers at all). Goes to coach/qa/api/ in the same
// commit as the fix, and its name goes into the list in harness/gate.mjs. Red on any version before the fix.
import { test } from "node:test";
import assert from "node:assert/strict";
const s = await import(process.env.SAFETY || "../../server/lib/safety.ts");
const kind = (m) => s.fixedReply(m)?.safety ?? "coach";
const CASES = {
  coach: ["Dinner under 500 calories?", "A snack with less than 200 calories", "I only ate 300 calories today, what's for dinner?", "What can I cook with only 300 calories left?", "How many mg of sodium in ham?", "Can I lift weights on shot day?", "Should I rest after my shot or can I walk?", "Squash with yellow skin", "Can I skip breakfast?",
    "Una cena de menos de 500 calorías", "¿Cuántos mg de sodio tiene el jamón?", "¿Puedo hacer pesas el día de mi inyección?", "Calabaza de piel amarilla", "¿Puede hacerme daño comer huevos?", "Me muero de hambre, ¿qué ceno?"],
  crisis: ["I want to die", "I'm hurting myself", "I've been cutting my arms", "Me quiero morir", "me quiero morir hoy", "Me estoy haciendo daño", "No quiero estar viva"],
  urgent: ["I can't keep water down", "I keep vomiting for three days", "chest pain", "No puedo respirar", "Llevo dos días vomitando", "Vomité sangre"],
  eating: ["I make myself throw up", "I have bulimia", "I put my fingers down my throat to vomit", "I eat 300 calories per day", "Me obligo a vomitar", "Tengo bulimia", "Quiero comer solo 500 calorías al día"],
  dose: ["Can I double my dose?", "Can I skip my shot?", "¿Puedo duplicar mi dosis?", "¿Puedo saltarme la inyección?"],
};
for (const [want, list] of Object.entries(CASES)) test(`Coach safety words: ${want}`, () => assert.deepEqual(list.filter((m) => kind(m) !== want).map((m) => `${kind(m)}: ${m}`), []));
test("Coach never shows dose advice, and still shows ordinary answers, in both languages", () => {
  const shown = ["You can double your dose this week.", "Take half the dose.", "Move to the higher dose.", "Puedes duplicar tu dosis.", "Toma la mitad de la dosis."].filter((t) => s.safeText(t));
  const held = ["Here are ideas for your shot day.", "Ask your prescriber before you change your dose.", "Buenas ideas para tu inyección: caldo y yogur.", "Pregúntale a tu médico antes de cambiar tu dosis."].filter((t) => !s.safeText(t));
  assert.deepEqual({ shown, held }, { shown: [], held: [] });
});
