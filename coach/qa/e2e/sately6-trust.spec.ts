// 1.0.1 trust fixes from Codex's audit (Coding 57d3ab8):
// C1 the consent text says what is really sent; C2 AI off survives a failed /consent and a server "no"
// is never flipped back; C3 Try again after a lost answer logs one meal and spends one check.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const sheet = UI.sheet;
const token = (page: Page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const api = async (page: Page, path: string, body?: unknown) => {
  const t = await token(page);
  const r = await fetch(`${SERVER}/api${path}`, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", authorization: `Bearer ${t}` }, body: body ? JSON.stringify(body) : undefined });
  return r.json();
};
const settle = (page: Page) => sheet(page).locator(".panel").evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished)));
async function openAiSheet(page: Page) {
  await UI.tabMe(page).click();
  await page.locator("#screen #ai").click();
  await settle(page);
}

test("C1: the consent sheet lists what is really sent and no longer says Coach stays on the phone", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.typeMeal(page).click();
  const s = sheet(page);
  await expect(UI.allowAi(page)).toBeVisible();
  for (const words of [/first name/i, /medicine's name/i, /last 7 days/i, /recent Coach messages/i, /Anthropic/]) await expect(s).toContainText(words);
  await expect(s).not.toContainText(/stays on this phone/i);
  await expect(s).toContainText(/never sent/i);
  await UI.allowAi(page).click(); await sheet(page).getByRole("button", { name: /cancel|close/i }).first().click();
  await openAiSheet(page);
  await expect(sheet(page)).toContainText(/recent Coach messages/i);
  await expect(sheet(page)).not.toContainText(/stays on this phone/i);
});

test("C2: AI turned off while /consent fails still reaches the server at the next start", async ({ app: page, problems }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.typeMeal(page).click(); await UI.allowAi(page).click(); await sheet(page).getByRole("button", { name: /cancel|close/i }).first().click();
  await expect.poll(async () => (await api(page, "/me")).aiConsent).toBe(true);
  await page.route("**/api/consent", (r) => r.abort("failed"));
  await openAiSheet(page);
  await sheet(page).locator("label.toggle", { has: page.locator("#aiok") }).click();
  await expect(sheet(page).locator("#aiok")).not.toBeChecked();
  await expect(UI.toast(page)).toContainText(/off on this phone/i);
  expect((await api(page, "/me")).aiConsent, "the server never heard it yet").toBe(true);
  await page.unroute("**/api/consent");
  const sent: any[] = []; page.on("request", (r) => { if (r.url().endsWith("/api/consent") && r.method() === "POST") sent.push(r.postDataJSON()); });
  await page.reload();
  await expect(page.locator("#tabs")).toBeVisible();
  await expect.poll(() => sent.length).toBeGreaterThan(0);
  expect(sent).toEqual([{ ai: false }]);
  await expect.poll(async () => (await api(page, "/me")).aiConsent).toBe(false);
  // Retried once only: another start sends nothing more.
  await page.reload(); await expect(page.locator("#tabs")).toBeVisible(); await page.waitForTimeout(800);
  expect(sent).toEqual([{ ai: false }]);
  problems.errors.splice(0); problems.serverErrors.length = 0; // the aborted /consent was ours
});

test("C2: a server 'no' (AI turned off on another phone) is never flipped back by this phone", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.typeMeal(page).click(); await UI.allowAi(page).click(); await sheet(page).getByRole("button", { name: /cancel|close/i }).first().click();
  await expect.poll(async () => (await api(page, "/me")).aiConsent).toBe(true);
  await api(page, "/consent", { ai: false }); // the other phone
  const sent: any[] = []; page.on("request", (r) => { if (r.url().endsWith("/api/consent") && r.method() === "POST") sent.push(r.postDataJSON()); });
  await page.reload();
  await expect(page.locator("#tabs")).toBeVisible(); await page.waitForTimeout(800);
  expect(sent, "this phone must not send AI back on").toEqual([]);
  expect((await api(page, "/me")).aiConsent).toBe(false);
  await openAiSheet(page);
  await expect(sheet(page).locator("#aiok")).not.toBeChecked();
});

test("C3: the first answer is lost, Try again: one meal, one free check, the same client_id", async ({ app: page, problems }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const ids: string[] = []; let lose = true;
  await page.route("**/api/meals", async (r) => {
    if (r.request().method() !== "POST") return r.continue();
    ids.push(r.request().postDataJSON().client_id);
    if (lose) { lose = false; await r.fetch(); return r.abort("failed"); } // the server saved it; the answer never arrived
    return r.continue();
  });
  await UI.typeMeal(page).click();
  if (await page.locator("#aiyes").isVisible().catch(() => false)) await page.locator("#aiyes").click();
  await sheet(page).locator("textarea").fill("two eggs and toast");
  await sheet(page).getByRole("button", { name: /check it/i }).click();
  await expect(sheet(page).getByRole("button", { name: /try again/i })).toBeVisible();
  await sheet(page).getByRole("button", { name: /try again/i }).click();
  // The described meal comes back as an estimate (a preview). The lost one and this one are the same estimate.
  await expect(sheet(page).getByRole("button", { name: /^log it$/i })).toBeVisible({ timeout: 15_000 });
  expect(ids.length).toBe(2);
  expect(ids[0]).toBeTruthy(); expect(ids[1]).toBe(ids[0]);
  expect((await api(page, "/me")).access.freeChecksLeft, "the retry spent no second free check").toBe(2);
  await sheet(page).getByRole("button", { name: /^log it$/i }).click();
  await expect(UI.mealsList(page)).toContainText(/two eggs and toast/i);
  const t = await token(page);
  const day = await (await fetch(`${SERVER}/api/day?day=${await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })}`, { headers: { authorization: `Bearer ${t}` } })).json();
  expect(day.meals.length, "one meal saved").toBe(1);
  expect((await api(page, "/me")).access.freeChecksLeft, "one free check spent").toBe(2);
  await expect(UI.freeChecksNote(page)).toContainText("2");
  problems.errors.splice(0); problems.serverErrors.length = 0; // the lost answer was ours
});

// ---- 4f8d800 (Codex C4, C6, C7) ----
const today = (page: Page) => page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; });
const serverMeals = async (page: Page) => (await api(page, `/day?day=${await today(page)}`)).meals;

test("C7: closing the sheet while a described meal is checked brings the estimate back; Log it saves it, with Undo", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  let release!: () => void; const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/meals", async (r) => { if (r.request().method() === "POST") { const res = await r.fetch(); await held; return r.fulfill({ response: res }); } return r.continue(); });
  await UI.typeMeal(page).click();
  if (await page.locator("#aiyes").isVisible().catch(() => false)) await page.locator("#aiyes").click();
  await sheet(page).locator("textarea").fill("two eggs and toast");
  await sheet(page).getByRole("button", { name: /check it/i }).click();
  const close = sheet(page).getByRole("button", { name: /^close$/i }).first();
  await expect(close).toBeVisible();
  await expect(sheet(page).getByRole("button", { name: /^cancel$/i })).toHaveCount(0);
  await close.click();
  release();
  // The check was already taken, so the estimate is shown instead of being thrown away. Nothing is saved yet.
  await expect(sheet(page).getByRole("button", { name: /^log it$/i })).toBeVisible();
  expect((await serverMeals(page)).length, "nothing saved before Log it").toBe(0);
  await sheet(page).getByRole("button", { name: /^log it$/i }).click();
  await expect(UI.toast(page)).toContainText(/two eggs and toast|logged/i);
  await expect(UI.toast(page).getByRole("button", { name: /undo/i })).toBeVisible();
  await expect.poll(async () => (await serverMeals(page)).length).toBe(1);
  await UI.toast(page).getByRole("button", { name: /undo/i }).click();
  await expect.poll(async () => (await serverMeals(page)).length).toBe(0);
});

test("C6: meal ideas stay on screen when the account refresh after them fails", async ({ app: page, problems }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  let ideasDone = false;
  page.on("response", (r) => { if (r.url().endsWith("/api/ideas")) ideasDone = true; });
  await page.route("**/api/me", (r) => (ideasDone && r.request().method() === "GET" ? r.fulfill({ status: 500, contentType: "application/json", body: '{"error":"Something went wrong."}' }) : r.continue()));
  await UI.whatToEat(page).click(); await UI.allowAi(page).click();
  await expect(UI.sheet(page)).toContainText(/cottage cheese/i);
  await page.waitForTimeout(1500);
  await expect(UI.sheet(page)).toContainText(/cottage cheese/i);
  await expect(UI.sheet(page)).not.toContainText(/something went wrong/i);
  problems.errors.splice(0); problems.serverErrors.length = 0; // the 500 was ours
});

test("C7: the 60-call AI cap says so in Coach, not 'your 3 coach chats'", async ({ app: page, problems }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const msg = "You've used your AI coach a lot today. It resets tomorrow, and you can still log meals by hand.";
  await page.route("**/api/coach", (r) => r.fulfill({ status: 429, contentType: "application/json", body: JSON.stringify({ error: msg, code: "ai_daily_cap" }) }));
  await page.locator('[data-tab="coach"]').first().click();
  await page.locator("#cmsg").fill("what should I eat?");
  await page.locator("#csend").click();
  if (await page.locator("#sheet #aiyes").isVisible().catch(() => false)) await page.locator("#sheet #aiyes").click();
  const c = page.locator("#screen .chat");
  await expect(c).toContainText(/a lot of AI for one day/i);
  await expect(c).toContainText(/resets tomorrow/i);
  await expect(c).not.toContainText(/3 coach chats/i);
  problems.errors.splice(0); problems.serverErrors.length = 0;
});

test("C7: offline Coach note no longer promises an answer", async ({ app: page, problems }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.locator('[data-tab="coach"]').first().click();
  await page.route("**/api/coach", (r) => r.abort("internetdisconnected"));
  await page.locator("#cmsg").fill("hello");
  await page.locator("#csend").click();
  if (await page.locator("#sheet #aiyes").isVisible().catch(() => false)) await page.locator("#sheet #aiyes").click();
  const c = page.locator("#screen .chat");
  await expect(c).toContainText(/if the app is open/i);
  await expect(c).not.toContainText(/I'll answer when you're back/i);
  problems.errors.splice(0); problems.serverErrors.length = 0;
});

test("C7: a meal check that fails after Close says so in a toast (not silent)", async ({ app: page, problems }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  let release!: () => void; const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/meals", async (r) => { if (r.request().method() !== "POST") return r.continue(); await held;
    return r.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "The AI is busy. Try again in a minute." }) }); });
  await UI.typeMeal(page).click();
  if (await page.locator("#aiyes").isVisible().catch(() => false)) await page.locator("#aiyes").click();
  await sheet(page).locator("textarea").fill("two eggs and toast");
  await sheet(page).getByRole("button", { name: /check it/i }).click();
  await sheet(page).getByRole("button", { name: /^close$/i }).first().click();
  await page.waitForTimeout(400); release();
  await expect(UI.toast(page)).toContainText(/wasn't logged/i);
  await expect(UI.toast(page)).toContainText(/busy/i);
  expect((await serverMeals(page)).length).toBe(0);
  problems.errors.splice(0); problems.serverErrors.length = 0;
});
