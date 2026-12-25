// The 1.1.0 update page: the texts fit Apple's limits and say what the app does, and the script that writes and
// sends the page can't act too early, touch prices, or change the reviewer's password.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const coach = fileURLToPath(new URL("../../", import.meta.url));
const L = JSON.parse(readFileSync(coach + "store/listing-1.1.0.json", "utf8"));
const app = readFileSync(coach + "app/www/app.js", "utf8"), cfg = readFileSync(coach + "app/www/config.js", "utf8");

test("1.1.0 texts fit Apple's limits", () => {
  for (const [k, max] of Object.entries({ name: 30, subtitle: 30, promotionalText: 170, keywords: 100, description: 4000, whatsNew: 4000, reviewNotesDemo: 4000 }))
    assert.ok(L[k]?.trim() && L[k].length <= max, `${k}: ${L[k]?.length} of ${max}`);
});

test("1.1.0 texts never say more goes to the AI than the app and the privacy page say (5.1.2(i))", () => {
  // Dec 24: the store text said the Monday note sends weights; the app says weight is never sent.
  const privacy = readFileSync(coach + "server/app/privacy/page.tsx", "utf8");
  assert.match(privacy, /We never send Anthropic your email, password, last name, weight/);
  const line = L.description.split("\n").find((x) => /our AI provider/.test(x));
  assert.match(line, /The privacy policy lists exactly what is sent/); assert.doesNotMatch(L.description, /weights and shot days|uses your week's/i);
});

test("1.1.0 texts: no medical claims, not medical advice, plans and links, same limits and prices as the app", () => {
  const all = [L.subtitle, L.description, L.promotionalText, L.keywords, L.whatsNew].join("\n");
  assert.doesNotMatch(all.replace(/never calculates doses/gi, ""), /\b(cures?|treats?|treatment for|prevents?|diagnos\w*|guarantee\w*|clinically proven|unlimited|dose calculator|calculates? (your )?doses?)\b/i);
  assert.match(L.description, /not medical advice/i); assert.match(L.description, /Always follow your doctor/);
  assert.match(L.description, /renews automatically/i); assert.match(L.description, /24 hours/);
  assert.match(L.description, /https:\/\/goodserving\.app\/terms/); assert.match(L.description, /https:\/\/goodserving\.app\/privacy/);
  assert.match(L.description, /up to 20 chats a day/); assert.match(app, /up to 20 chats a day/);
  assert.match(L.description, /everything that uses AI|Everything that uses AI/);
  assert.match(L.reviewNotesDemo, /\$12\.99 a month and \$79\.99 a year/); assert.match(cfg, /\$12\.99\/month/); assert.match(cfg, /\$79\.99\/year/);
  // The Pro page stopped opening after setup in 1.1.0; it opens after the first logged meal (review notes said the old way).
  for (const t of [L.subscriptionReviewNote, L.yearly.reviewNote, L.reviewNotesDemo]) { assert.doesNotMatch(t, /after setup/i); assert.match(t, /after the first logged meal/); assert.match(t, /See Pro/); }
  assert.doesNotMatch(L.name + L.subtitle + L.keywords, /ozempic|wegovy|mounjaro|zepbound|rybelsus|foundayo/i);
});

test("Dec 25: the notes explain the age question, the text says two taps and links both state health pages", () => {
  for (const n of [L.reviewNotes, L.reviewNotesDemo]) { assert.match(n, /adults 18 and older/); assert.match(n, /Declared Age Range/); assert.match(n, /never sent to us/); assert.ok(n.length <= 4000); }
  assert.doesNotMatch(L.description, /one tap/); assert.match(L.description, /in two taps/);
  for (const u of ["health-data-privacy", "nevada-health-data-privacy"]) assert.ok(L.description.includes("https://goodserving.app/" + u));
});

test("the old name is only where Apple's reviewer needs it", () => {
  // Dec 23: "SATELY PRO" and one "Sately is a food..." were still in the description after the rename.
  const { reviewNotes, reviewNotesDemo, ...shown } = L;
  assert.doesNotMatch(JSON.stringify(shown).replaceAll("sately_pro_yearly", ""), /sately/i);
});

test("the six 1.1.0 store pictures are iPhone 6.9\" size", () => {
  for (let n = 1; n <= 6; n++) {
    const b = readFileSync(`${coach}store/screenshots-1.1.0/sately-${n}.png`);
    assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], [1320, 2868]);
  }
});

test("update script: waits for 1.0, never sends an unfinished page, leaves prices and the password alone", () => {
  assert.equal(execFileSync("python3", ["-B", coach + "qa/store/update_1_1_0_check.py"]).toString().trim().split("\n").pop(), "ok");
});
