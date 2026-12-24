// The phone answers urgent, crisis, eating and dose messages itself, before the AI question and without any request.
// It must say exactly what the server says: www/safety.js is made from the server's rules by scripts/safety-rules.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { build } from "../scripts/safety-rules.mjs";
import { safetyReply } from "../www/safety.js";
import { chatHistory } from "../www/lib.js";
import { fixedReply } from "../../server/lib/safety.ts";
import { safetySources } from "../../server/lib/sources.ts";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
test("www/safety.js is up to date with the server's rules", async () =>
  assert.equal(read("../www/safety.js"), await build(), "run: node scripts/safety-rules.mjs"));

test("the app has no lookbehind: iOS 15.0 to 16.3 can't read it and the app would not open", () => {
  const www = new URL("../www/", import.meta.url);
  for (const f of readdirSync(www).filter((x) => x.endsWith(".js"))) assert.ok(!/\(\?<[=!]/.test(read(`../www/${f}`)), f);
});

// Every sentence in the server's own safety tests, alone and glued to others in the ways people type.
const lines = ["coach-risk", "spanish-safety", "coach"].flatMap((f) =>
  [...read(`../../server/tests/${f}.test.ts`).matchAll(/"((?:[^"\\\n]|\\.){3,400})"/g)].map((m) => { try { return JSON.parse(`"${m[1]}"`); } catch { return ""; } })).filter(Boolean);
const same = (message) => {
  const server = fixedReply(message), phone = safetyReply(message);
  assert.deepEqual(phone && { reply: phone.reply, safety: phone.safety, sources: phone.sources },
    server && { ...server, sources: safetySources(server.safety) }, message);
  return phone?.safety;
};
test("the phone and the server give the same answer, word for word", () => {
  assert.ok(lines.length > 500, `only ${lines.length} sentences`);
  const seen = {};
  for (const m of lines) { const k = same(m) || "none"; seen[k] = (seen[k] || 0) + 1; }
  for (const k of ["crisis", "urgent", "eating", "dose", "none"]) assert.ok(seen[k] > 20, `${k}: ${seen[k]}`);
});
test("also when messages are joined, cut, in capitals or full of numbers", () => {
  const glue = [" ", ", ", ". ", "\n", "...", " 1,200 ", " 1.200.000 cal ", "! ", "2", "-", " mg "];
  lines.forEach((m, i) => {
    const other = lines[(i * 7 + 13) % lines.length];
    same(m + glue[i % glue.length] + other); same(m.toUpperCase()); same(m.slice(Math.floor(m.length / 3))); same(`${i}${m}`);
  });
});
test("nothing typed is not an emergency", () => { for (const m of ["", "  ", null, undefined]) assert.equal(safetyReply(m), null); });

test("what was said while AI was off is never sent to the AI later", () => {
  const chat = [{ role: "user", text: "I can't keep water down", local: true }, { role: "coach", text: "Call your doctor.", local: true }, { role: "user", text: "Dinner idea?" }];
  assert.deepEqual(chatHistory(chat), [{ role: "user", text: "Dinner idea?" }]);
});

test("an underscore before the words doesn't hide them", () => {
  for (const s of ["_i want to die", "I_want to die", "*_I can't keep water down_*"]) assert.ok(same(s), s);
});
