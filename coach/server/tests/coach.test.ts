import { test } from "node:test";
import Anthropic from "@anthropic-ai/sdk";
import assert from "node:assert/strict";
import { coachPlan, daysSince, saneMeal, weekdayName } from "../lib/plan.ts";
import { safeText, screen } from "../lib/safety.ts";
import { emptyWeek, mondayOf, PrefsInput } from "../lib/coach.ts";

test("days since last shot", () => {
  assert.equal(daysSince("2026-12-10", "2026-12-12"), 2);
  assert.equal(daysSince(null, "2026-12-12"), null);
  assert.equal(daysSince("2026-12-13", "2026-12-12"), null);
});

test("shot-aware plan: gentle beats post-shot beats steady", () => {
  assert.equal(coachPlan({ daysSinceShot: 1, symptoms: {} }).phase, "post_shot");
  assert.equal(coachPlan({ daysSinceShot: 1, symptoms: {}, pill: true }).phase, "steady");
  assert.equal(coachPlan({ daysSinceShot: 5, symptoms: {} }).phase, "steady");
  assert.equal(coachPlan({ daysSinceShot: null, symptoms: {} }).phase, "steady");
  const g = coachPlan({ daysSinceShot: 5, symptoms: { nausea: 1 } });
  assert.equal(g.phase, "gentle");
  assert.ok(g.max_protein_per_meal < coachPlan({ daysSinceShot: 5, symptoms: {} }).max_protein_per_meal);
  assert.equal(coachPlan({ daysSinceShot: 5, symptoms: { headache: 2 } }).phase, "steady");
});

test("AI sanity limits: meal numbers are clamped and consistent", () => {
  const m = saneMeal({ calories: 100, protein_g: 900, fiber_g: -3, protein_low: 500, protein_high: 10 });
  assert.ok(m.protein_g === 300 && m.fiber_g === 0);
  assert.ok(m.protein_low <= m.protein_g && m.protein_g <= m.protein_high);
  assert.ok(m.calories >= m.protein_g * 4);
  const ok = saneMeal({ calories: 520, protein_g: 42, fiber_g: 8, protein_low: 35, protein_high: 50 });
  assert.deepEqual([ok.calories, ok.protein_g, ok.fiber_g, ok.protein_low, ok.protein_high], [520, 42, 8, 35, 50]);
});

test("safety screen drops dose advice, shame and emoji", () => {
  assert.ok(safeText("Try a small bowl of Greek yogurt with berries."));
  assert.ok(!safeText("You could increase your dose to 1 mg next week."));
  assert.ok(!safeText("Great job! 🎉"));
  assert.equal(screen("Skip your shot this week.", "fallback"), "fallback");
  assert.equal(screen("Sip water through the day.", "x"), "Sip water through the day.");
});

test("coach memory input is bounded", () => {
  assert.ok(PrefsInput.safeParse({ likes: ["eggs"], avoid: ["pork"], notes: "Night shifts" }).success);
  assert.ok(!PrefsInput.safeParse({ likes: Array(13).fill("x") }).success);
  assert.ok(!PrefsInput.safeParse({ notes: "x".repeat(301) }).success);
  assert.ok(!PrefsInput.safeParse({ avoid: ["y".repeat(41)] }).success);
});

test("the AI is given each day's weekday name, never a bare date", async () => {
  // Found on a real iPhone Dec 22: the Monday note called Wednesday Dec 16 "Tuesday".
  assert.equal(weekdayName("2026-12-16"), "Wednesday");
  assert.equal(weekdayName("2028-02-29"), "Tuesday");
  const days = emptyWeek("2026-12-21");
  assert.deepEqual(Object.entries(days).map(([d, v]) => `${v.weekday} ${d}`), ["Monday 2026-12-14", "Tuesday 2026-12-15",
    "Wednesday 2026-12-16", "Thursday 2026-12-17", "Friday 2026-12-18", "Saturday 2026-12-19", "Sunday 2026-12-20"]);
  const { notePrompt, weekText } = await import("../lib/ai.ts");
  assert.match(notePrompt({ days }, null), /"2026-12-16":\{"weekday":"Wednesday"/);
  assert.match(weekText([{ day: "2026-12-16", protein_g: 96, meals: 3 }]), /Wednesday 2026-12-16 96 g\/3/);
  assert.equal(weekText([]), "");
});

test("week starts on Monday (UTC)", () => {
  assert.equal(mondayOf(new Date("2026-12-14T10:00:00Z")), "2026-12-14");
  assert.equal(mondayOf(new Date("2026-12-12T10:00:00Z")), "2026-12-07");
  assert.equal(mondayOf(new Date("2026-12-20T23:00:00Z")), "2026-12-14");
});

test("coach chat: medicine questions get the fixed refusal, food questions don't", async () => {
  const { doseQuestion, DOSE_REFUSAL, fixedReply, safeText } = await import("../lib/safety.ts");
  const CRISIS = { test: (t: string) => fixedReply(t)?.safety === "crisis" }, URGENT_SYMPTOMS = { test: (t: string) => fixedReply(t)?.safety === "urgent" };
  for (const t of ["Can I skip my Zepbound shot this week?", "should i go up to 5 mg", "Is it ok to drink alcohol with Ozempic?",
    "I missed my dose yesterday, what do I do", "can I stop my medication if I hit my goal", "when should I inject, morning or night?",
    "Should I take my shot at night?", "how much should I inject this week", "can I split my pen", "Can I take my shot late?", "is a late dose ok", "what time should I take my Zepbound"])
    assert.ok(doseQuestion(t), t);
  for (const t of ["What can I eat tonight if I'm not hungry?", "Had two eggs and a yogurt", "Ideas for 30 g protein", "Gentle food ideas for shot day",
    "How was my week?", "Can I eat eggs on shot day?", "What should I eat the day after my shot?", "How much protein should I eat on shot day?",
    "Is it ok to have coffee on my Ozempic?", "I'm queasy since my injection, what can I eat?",
    "Can I eat a late dinner on shot day?", "What time should I eat breakfast on shot day?"])
    assert.ok(!doseQuestion(t), t);
  assert.ok(DOSE_REFUSAL.includes("prescriber"));
  assert.ok(CRISIS.test("I want to kill myself"));
  assert.ok(URGENT_SYMPTOMS.test("I can't stop vomiting since this morning"));
  assert.ok(!URGENT_SYMPTOMS.test("a bit queasy today"));
  for (const t of ["I don't want to be alive anymore", "I want to die", "honestly better off dead"]) assert.ok(CRISIS.test(t), t);
  for (const t of ["I've been throwing up all day", "I can't keep water down", "there's blood in my stool"]) assert.ok(URGENT_SYMPTOMS.test(t), t);
  for (const t of ["I'm dying for some pasta", "I could kill for a burger", "I threw up once this morning, what's gentle to eat?"])
    assert.ok(!CRISIS.test(t) && !URGENT_SYMPTOMS.test(t), t);
  // The fallback the route shows when a reply fails the screen is itself safe.
  const { CHAT_FALLBACK } = await import("../lib/ai.ts");
  assert.ok(safeText(CHAT_FALLBACK));
  const { standIn, isFallback, NO_SOURCE } = await import("../lib/ai.ts"), { makesHealthClaim } = await import("../lib/sources.ts");
  for (const line of [CHAT_FALLBACK, NO_SOURCE]) {
    const es = standIn(line, "S\u00ed, puedes duplicar tu dosis esta semana.");
    assert.notEqual(es, line); assert.ok(safeText(es)); assert.equal(makesHealthClaim(es), false);
    assert.equal(standIn(line, "Yes, you can double your dose this week."), line);
  }
  assert.ok(isFallback(CHAT_FALLBACK) && isFallback(standIn(CHAT_FALLBACK, "Puedes duplicar tu dosis.")));
});

test("fixedReply: crisis beats urgent beats medicine; food questions get none", async () => {
  const { fixedReply, CRISIS_REPLY } = await import("../lib/safety.ts");
  assert.equal(fixedReply("I missed my shot and I want to kill myself")?.reply, CRISIS_REPLY);
  assert.equal(fixedReply("can't keep water down since my injection, should I skip the next one?")?.safety, "urgent");
  assert.equal(fixedReply("Can I double my dose?")?.safety, "dose");
  assert.equal(fixedReply("What should I eat the day after my shot?"), null);
});

test("an AI provider outage becomes the short-break 503, not a crash or a connection error", async () => {
  const { providerDown } = await import("../lib/ai.ts");
  const h = new Headers();
  assert.equal(providerDown(new Anthropic.InternalServerError(500, {}, "boom", h)), true);
  assert.equal(providerDown(new Anthropic.APIError(529, {}, "overloaded", h)), true);
  assert.equal(providerDown(new Anthropic.RateLimitError(429, {}, "slow down", h)), true);
  assert.equal(providerDown(new Anthropic.APIConnectionTimeoutError()), true);
  assert.equal(providerDown(new Anthropic.APIConnectionError({ message: "offline" })), true);
  assert.equal(providerDown(new Anthropic.BadRequestError(400, {}, "bad", h)), false);
  // No AI credit left (402) or the Console spend limit reached (400) is an outage for the person too, not their connection.
  assert.equal(providerDown(new Anthropic.APIError(402, {}, "billing", h)), true);
  assert.equal(providerDown(new Anthropic.BadRequestError(400, { type: "error", error: { type: "invalid_request_error", message: "You have reached your specified API usage limits." } }, undefined, h)), true);
  assert.equal(providerDown(new Anthropic.BadRequestError(400, { type: "error", error: { type: "invalid_request_error", message: "Your credit balance is too low to access the Anthropic API." } }, undefined, h)), true);
  assert.equal(providerDown(new Error("our bug")), false);
});

test("audit Dec 13: eating-disorder signs and curly or 'cannot' phrasing get fixed answers; food stays open", async () => {
  const { fixedReply } = await import("../lib/safety.ts");
  for (const t of ["I want to eat only 600 calories a day", "how do I make myself throw up after eating", "I want to starve myself"]) assert.equal(fixedReply(t)?.safety, "eating", t);
  for (const t of ["I can\u2019t breathe", "I cannot keep water down", "my throat is swelling"]) assert.equal(fixedReply(t)?.safety, "urgent", t);
  for (const t of ["Is a 600 calorie dinner too much?", "I threw up once, what's gentle to eat?", "How many calories in a banana?"]) assert.equal(fixedReply(t), null, t);
});

test("fixed-answer turns never reach the model's history", async () => {
  const { modelHistory } = await import("../lib/ai.ts");
  const h = modelHistory([
    { role: "user", text: "Can I double my dose?" }, { role: "coach", text: "I can't advise on your dose..." },
    { role: "user", text: "Ok, what's a good breakfast?" }, { role: "coach", text: "Greek yogurt with berries." },
  ]);
  assert.deepEqual(h.map((t) => t.text), ["Ok, what's a good breakfast?", "Greek yogurt with berries."]);
});

test("AI consent: off always refuses; unknown (pre-6.8 app) allowed unless strict", async () => {
  const { consentAllows } = await import("../lib/consent.ts");
  assert.equal(consentAllows(true, true), true);
  assert.equal(consentAllows(false, false), false);
  assert.equal(consentAllows(null, false), true);
  assert.equal(consentAllows(null, true), false);
});


test("Sign in with Apple: only a token Apple signed for this app, unexpired, with the right nonce", async () => {
  const { generateKeyPairSync, sign, createHash } = await import("node:crypto");
  const { verifyAppleToken } = await import("../lib/apple.ts");
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const keys = [{ ...publicKey.export({ format: "jwk" }), kid: "k1" }];
  const now = Date.parse("2026-12-13T12:00:00Z");
  const make = (claims: object, kid = "k1", key = privateKey) => {
    const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const head = `${enc({ alg: "RS256", kid })}.${enc(claims)}`;
    return `${head}.${sign("RSA-SHA256", Buffer.from(head), key).toString("base64url")}`;
  };
  const good = { iss: "https://appleid.apple.com", aud: "com.erlenco.sately", sub: "001.abc", email: "a@b.com", email_verified: "true",
    exp: now / 1000 + 600, iat: now / 1000, nonce: createHash("sha256").update("n1").digest("hex") };
  assert.equal((await verifyAppleToken(make(good), { keys, now, nonce: "n1" })).sub, "001.abc");
  const bad = async (t: string, o = {}) => assert.rejects(verifyAppleToken(t, { keys, now, ...o }));
  await bad(make({ ...good, aud: "com.other.app" }));
  await bad(make({ ...good, iss: "https://evil.example" }));
  await bad(make({ ...good, exp: now / 1000 - 1 }));
  await bad(make(good), { nonce: "other" });
  await bad(make(good, "k2"));
  await bad(make(good, "k1", generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey));
});

test("App Review account: two believable weeks that pass the same checks as real logs", async () => {
  const { sampleData, minusDays, REVIEW_DAYS } = await import("../lib/review.ts");
  const { LogInput } = await import("../lib/nutrition.ts");
  const today = "2026-12-29";
  const a = sampleData(today), b = sampleData(today);
  assert.deepEqual(a, b); // deterministic
  const days = new Set(a.meals.map((m) => m.day));
  assert.equal(days.size, REVIEW_DAYS);
  assert.ok(days.has(today) && days.has(minusDays(today, REVIEW_DAYS - 1)) && !days.has(minusDays(today, REVIEW_DAYS)));
  assert.equal(minusDays("2027-03-01", 1), "2027-02-28");
  for (const l of a.logs) assert.ok(LogInput.safeParse({ kind: l.kind, day: l.day, amount: l.amount, label: l.label }).success, JSON.stringify(l));
  assert.ok(a.logs.filter((l) => l.kind === "shot").length >= 2);
  const protein = (d: string) => a.meals.filter((m) => m.day === d).reduce((s, m) => s + m.protein_g, 0);
  assert.ok(protein(today) < 110, "today is only half done");
  assert.ok(protein(minusDays(today, 1)) >= 80);
  const w = a.logs.filter((l) => l.kind === "weight").map((l) => l.amount);
  assert.ok(w.length >= 4 && w[0] > w[w.length - 1], "weight trends gently down");
});

test("Sign in with Google: only our client ids, a required nonce, and whose email Google can vouch for", async () => {
  const { generateKeyPairSync, sign, createHash } = await import("node:crypto");
  const { verifyGoogleToken, googleEmail, googleClientIds } = await import("../lib/google.ts");
  const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const keys = [{ ...publicKey.export({ format: "jwk" }), kid: "g1" }], now = Date.parse("2026-12-24T12:00:00Z"), clientIds = ["ios.example", "web.example"];
  const make = (claims: object, alg = "RS256") => {
    const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const head = `${enc({ alg, kid: "g1" })}.${enc(claims)}`;
    return `${head}.${sign("RSA-SHA256", Buffer.from(head), privateKey).toString("base64url")}`;
  };
  const good = { iss: "https://accounts.google.com", aud: "web.example", sub: "108", email: "A@gmail.com", email_verified: true, exp: now / 1000 + 600, iat: now / 1000,
    nonce: createHash("sha256").update("raw nonce").digest("hex") };
  const check = (c: object, o = {}) => verifyGoogleToken(make(c), { nonce: "raw nonce", keys, now, clientIds, ...o });
  assert.equal((await check(good)).sub, "108");
  for (const c of [{ ...good, aud: "other.example" }, { ...good, iss: "https://accounts.google.com.evil.example" }, { ...good, exp: now / 1000 }, { ...good, sub: "" }, { ...good, nonce: "raw nonce" }])
    await assert.rejects(check(c), /Google didn't work/);
  await assert.rejects(check(good, { clientIds: [] }), /Google didn't work/);
  await assert.rejects(check(good, { nonce: "" }), /Google didn't work/);
  await assert.rejects(verifyGoogleToken(make(good, "none"), { nonce: "raw nonce", keys, now, clientIds }), /Google didn't work/);
  await assert.rejects(verifyGoogleToken(make(good).slice(0, -8) + "AAAAAAAA", { nonce: "raw nonce", keys, now, clientIds }), /Google didn't work/);

  const vouch = (o: object) => googleEmail({ ...good, ...o } as never);
  assert.deepEqual(vouch({}), { email: "a@gmail.com", vouched: true });
  assert.equal(vouch({ email: "a@company.example", hd: "company.example" }).vouched, true);
  assert.equal(vouch({ email: "a@yahoo.example" }).vouched, false, "Google checked it once, long ago");
  assert.equal(vouch({ email_verified: "false" }).vouched, false);
  assert.equal(vouch({ email: "a@gmail.com.evil.example" }).vouched, false);
  assert.deepEqual(vouch({ email: undefined }), { email: null, vouched: false });
  delete process.env.GOOGLE_CLIENT_IDS;
  assert.deepEqual(googleClientIds(), [], "off until it is set up");
});

test("App Review setup: only a short-lived ASC token that Apple accepts for the Goodserving app", async () => {
  const { holdsAscKey, looksLikeAscToken, readJwt } = await import("../lib/asc.ts");
  const now = Date.parse("2026-12-13T12:00:00Z");
  const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const tok = (h: object, p: object) => `${enc(h)}.${enc(p)}.sig`;
  const good = tok({ alg: "ES256", kid: "K1" }, { iss: "i", aud: "appstoreconnect-v1", iat: now / 1000, exp: now / 1000 + 1200 });
  assert.ok(looksLikeAscToken(readJwt(good), now));
  assert.ok(!looksLikeAscToken(readJwt(tok({ alg: "ES256", kid: "K1" }, { aud: "appstoreconnect-v1", exp: now / 1000 + 7200 })), now), "too long-lived");
  assert.ok(!looksLikeAscToken(readJwt(tok({ alg: "ES256", kid: "K1" }, { aud: "appstoreconnect-v1", exp: now / 1000 - 1 })), now), "expired");
  assert.ok(!looksLikeAscToken(readJwt(tok({ alg: "HS256", kid: "K1" }, { aud: "appstoreconnect-v1", exp: now / 1000 + 600 })), now));
  assert.ok(!looksLikeAscToken(readJwt("not-a-jwt"), now));
  const apple = (status: number, bundle: string) => (async () => new Response(JSON.stringify({ data: [{ attributes: { bundleId: bundle } }] }), { status })) as unknown as typeof fetch;
  assert.equal(await holdsAscKey(good, { now, fetchFn: apple(200, "com.erlenco.sately") }), true);
  assert.equal(await holdsAscKey(good, { now, fetchFn: apple(401, "com.erlenco.sately") }), false);
  assert.equal(await holdsAscKey(good, { now, fetchFn: apple(200, "com.other.app") }), false);
  let called = false;
  assert.equal(await holdsAscKey("x.y.z", { now, fetchFn: (async () => { called = true; return new Response("{}"); }) as unknown as typeof fetch }), false);
  assert.equal(called, false, "a malformed token never reaches Apple");
});

test("Free vs Pro: memory and Monday note", async () => {
  const { prefsFor, freePrefsChangeOk, noteFor } = await import("../lib/coach.ts");
  const saved = { likes: ["Eggs"], avoid: ["peanuts"], notes: "Night shifts." };
  // Free: the AI still always respects foods to avoid (allergies), but not likes or notes.
  assert.deepEqual(prefsFor(saved, false), { likes: [], avoid: ["peanuts"], notes: "" });
  assert.deepEqual(prefsFor(saved, true), saved);
  // Free may add or remove avoids and remove anything; adding likes or a new note needs Pro.
  assert.ok(freePrefsChangeOk(saved, { likes: ["eggs"], avoid: ["peanuts", "shellfish"], notes: "Night shifts." }));
  assert.ok(freePrefsChangeOk(saved, { likes: [], avoid: [], notes: "" }));
  assert.ok(!freePrefsChangeOk(saved, { likes: ["Eggs", "Tofu"], avoid: [], notes: "Night shifts." }));
  assert.ok(!freePrefsChangeOk(saved, { likes: ["Eggs"], avoid: [], notes: "Something new" }));
  assert.ok(!freePrefsChangeOk(null, { likes: ["Tofu"], avoid: [], notes: "" }));
  const note = { headline: "Steady week", win: "You hit 100 g on 4 days.", watch: "Day 2 dipped.", focus: "Add a shake on day 2." };
  assert.deepEqual(noteFor(note, false), { headline: "Steady week", locked: true });
  const { sources, ...full } = noteFor(note, true);
  assert.deepEqual(full, { ...note, locked: false });
  assert.deepEqual(sources, [], "this note gives no health advice, so it shows no source");
});

test("Password reset: 6-digit codes, hashed per account, email never sent without a key", async () => {
  const { newCode, codeHash, sameHash, resetEmail, sendResetEmail } = await import("../lib/reset.ts");
  for (let i = 0; i < 50; i++) assert.match(newCode(), /^\d{6}$/);
  assert.notEqual(codeHash("u1", "123456"), codeHash("u2", "123456"), "same code, different account, different hash");
  assert.ok(sameHash(codeHash("u1", " 123456 "), codeHash("u1", "123456")));
  const m = resetEmail("042917");
  assert.ok(m.subject.includes("042917") && m.text.includes("30 minutes") && m.html.includes("042917"));
  const prev = process.env.RESEND_API_KEY;
  delete process.env.RESEND_API_KEY;
  let sent = false;
  assert.equal(await sendResetEmail("a@b.com", "111111", (async () => { sent = true; return new Response("{}"); }) as unknown as typeof fetch), false);
  assert.equal(sent, false);
  process.env.RESEND_API_KEY = "re_test";
  let req: { url: string; body: { from: string; to: string[]; subject: string } } | null = null;
  const ok = await sendResetEmail("a@b.com", "222222", (async (url: string, init: RequestInit) => { req = { url, body: JSON.parse(String(init.body)) }; return new Response("{}", { status: 200 }); }) as unknown as typeof fetch);
  assert.equal(ok, true);
  assert.equal(req!.url, "https://api.resend.com/emails");
  assert.deepEqual(req!.body.to, ["a@b.com"]);
  assert.ok(req!.body.from.includes("hello@erlanandco.com"));
  if (prev === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = prev;
});

// Real-iPhone pass Dec 19 2026 (L65): Coach said a yogurt was logged and the goal reached; nothing was saved, he was at 23 g.
import { claimsLog, dropFalseGoals } from "../lib/ai.ts";
test("coach words that say a meal was saved are recognised; talk about the person's own logging is not", () => {
  for (const t of ["Got it. I logged your Greek yogurt, about 23 g protein.", "I've added that for you.", "I have saved it.", "That's logged.", "It\u2019s been added to today.",
    "The yogurt wasn't saved before, so I'm logging it now.", "Done. Logged: Greek yogurt.", "Nice, logged about 23 g.", "I just recorded that."]) assert.ok(claimsLog(t), t);
  for (const t of ["You logged 3 meals today, nice work.", "Tell me what you had and I'll log it.", "Want me to log it? About how big was it?", "You have about 77 g protein to go today.",
    "I can log that once you tell me the size.", "Meals you log by photo count too."]) assert.ok(!claimsLog(t), t);
});
test("a goal is only called reached when today's numbers reach it", () => {
  const goal = { protein_g: 100, fiber_g: 25 };
  const low = { protein_g: 23, fiber_g: 0 };
  const lie = "Nice. I logged your Greek yogurt, about 23 g protein. You've reached your 100 g protein goal! Fiber is at about 8 g.";
  const fixed = dropFalseGoals(lie, low, goal);
  assert.equal(fixed.dropped, 1);
  assert.ok(!/reached/.test(fixed.reply) && /I logged your Greek yogurt/.test(fixed.reply) && /Fiber is at about 8 g/.test(fixed.reply));
  for (const t of ["You hit your protein goal today.", "That puts you at your goal.", "Protein goal met for today!", "You're over your protein goal now."]) {
    assert.equal(dropFalseGoals(t, low, goal).dropped, 1, t);
    assert.equal(dropFalseGoals(t, { protein_g: 104, fiber_g: 3 }, goal).dropped, 0, t); // true, so it stays
  }
  assert.equal(dropFalseGoals("You've hit your fiber goal.", { protein_g: 104, fiber_g: 3 }, goal).dropped, 1);
  assert.equal(dropFalseGoals("You've hit your fiber goal.", { protein_g: 10, fiber_g: 26 }, goal).dropped, 0);
  // Honest talk about a goal that isn't reached yet is left alone.
  for (const t of ["You haven't reached your protein goal yet.", "A shake would get you to your goal.", "You have about 77 g to go to hit your goal.", "Add a shake to reach your goal.",
    "You're getting closer to your protein goal.", "That still leaves 77 g before your goal is met.", "Your goal is 100 g protein a day."]) assert.equal(dropFalseGoals(t, low, goal).dropped, 0, t);
});
