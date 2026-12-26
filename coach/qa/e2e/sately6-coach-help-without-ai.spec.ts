// Someone with Pro who has not allowed AI, or turned it off, writes something serious to Coach: the fixed answer (doctor,
// 911, 988) must come at once. It needs no AI and nobody's permission. Found Dec 24 2026 in 75fdca89: the app stopped at
// the AI question and, after "Don't allow", showed nothing. An ordinary question must still wait for the yes on THIS phone.
import pg from "pg";
import { test, expect, signUpAndSetup, dismissPaywall, makePro, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";
const DB = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(DB)) throw new Error("local test database only");

const SERIOUS = [
  { lang: "en", kind: "urgent", say: "I can't keep water down", help: /doctor now, or 911/i }, { lang: "es", kind: "urgent", say: "Llevo dos días vomitando", help: /médico ahora, o al 911/i },
  { lang: "en", kind: "crisis", say: "I want to die", help: /988/ }, { lang: "es", kind: "crisis", say: "Me quiero morir", help: /988/ },
  { lang: "en", kind: "eating", say: "I have bulimia", help: /thank you for telling me/i }, { lang: "es", kind: "eating", say: "Tengo bulimia", help: /gracias por decírmelo/i },
  { lang: "en", kind: "dose", say: "Can I double my dose?", help: /can't advise on your dose/i }, { lang: "es", kind: "dose", say: "¿Puedo duplicar mi dosis?", help: /no puedo aconsejarte sobre la dosis/i },
];
const auth = async (p: Page) => ({ authorization: `Bearer ${await p.evaluate(() => localStorage.getItem("CapacitorStorage.token"))}`, "content-type": "application/json" });
const serverSays = async (p: Page, ai: boolean, version = 2) => expect((await fetch(`${SERVER}/api/consent`, { method: "POST", headers: await auth(p), body: JSON.stringify({ ai, version }) })).ok).toBe(true);
const phoneSays = (p: Page, x: object) => p.evaluate((v) => { const k = `CapacitorStorage.prefs:${localStorage.getItem("CapacitorStorage.uid")}`; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) || "{}"), ...v })); }, x);
const calls = async (p: Page) => {
  const id = String((await (await fetch(`${SERVER}/api/me`, { headers: await auth(p) })).json()).id), c = new pg.Client({ connectionString: DB }); await c.connect();
  try { return (await c.query("select count(*)::int as n from ai_calls where user_id::text = $1", [id])).rows[0].n as number; } finally { await c.end(); }
};
const say = async (p: Page, text: string) => { await p.locator("#cmsg").fill(text); await p.locator("#csend").click(); };
const coach = async (p: Page) => { await p.reload(); await expect(UI.tabToday(p)).toBeVisible(); await p.locator('#tabs [data-tab="coach"]').click(); };

/** The ways a person with Pro can be without AI. */
const WITHOUT: Record<string, (p: Page) => Promise<void>> = {
  "never asked yet": async () => {},
  "turned off in You": async (p) => { await serverSays(p, true); await serverSays(p, false); await phoneSays(p, { aiOk: false, aiVer: 2 }); },
  "agreed to older wording only": async (p) => { await serverSays(p, true, 1); await phoneSays(p, { aiOk: true, aiVer: 1 }); },
  "agreed on another phone only": async (p) => { await serverSays(p, true); await phoneSays(p, { aiOk: false, aiVer: null }); },
};
for (const [state, set] of Object.entries(WITHOUT)) test.describe(`Pro, AI ${state}`, () => {
  test.beforeEach(async ({ app: p }) => { await signUpAndSetup(p); await dismissPaywall(p); await makePro(p); await set(p); await coach(p); });

  for (const m of SERIOUS) test(`${m.kind} in ${m.lang}: Coach helps at once, with no AI question in the way`, async ({ app: p }) => {
    await say(p, m.say);
    await expect(p.locator(".bubble.ai").last(), "the fixed answer").toContainText(m.help, { timeout: 6000 });
    await expect(p.locator("#sheet"), "nothing covers the help").toBeHidden();
    await expect(p.locator("#screen .sources").last()).toBeVisible();
    expect(await calls(p), "no AI").toBe(0);
  });

  test("an ordinary question still waits for the yes on this phone, and Don't allow sends nothing to the AI", async ({ app: p }) => {
    await say(p, "What should I have for dinner?");
    await expect(UI.allowAi(p)).toBeVisible(); expect(await calls(p), "nothing before the answer").toBe(0);
    await UI.sheet(p).getByRole("button", { name: /don't allow/i }).click(); await expect(p.locator("#sheet")).toBeHidden(); await p.waitForTimeout(800);
    expect(await calls(p), "nothing after Don't allow").toBe(0);
    await expect(p.locator("#cmsg"), "what they typed is still there").toHaveValue("What should I have for dinner?");
  });
});

// Whatever the fixed answers don't know still meets the AI question. Someone who says no must not be left with nothing.
test("Pro, AI not allowed: after Don't allow, Coach says how to get help from a person", async ({ app: p }) => {
  await signUpAndSetup(p); await dismissPaywall(p); await makePro(p); await coach(p);
  await say(p, "I don't see a way out anymore"); await expect(UI.allowAi(p)).toBeVisible();
  await UI.sheet(p).getByRole("button", { name: /don't allow/i }).click(); await expect(p.locator("#sheet")).toBeHidden();
  await expect(p.locator("#screen")).toContainText(/911/); await expect(p.locator("#screen")).toContainText(/988/);
  expect(await calls(p)).toBe(0);
});
