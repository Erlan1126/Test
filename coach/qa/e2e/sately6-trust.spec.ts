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
  await expect(sheet(page).getByRole("button", { name: /^done$/i })).toBeVisible({ timeout: 15_000 });
  expect(ids.length).toBe(2);
  expect(ids[0]).toBeTruthy(); expect(ids[1]).toBe(ids[0]);
  const t = await token(page);
  const day = await (await fetch(`${SERVER}/api/day?day=${await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })}`, { headers: { authorization: `Bearer ${t}` } })).json();
  expect(day.meals.length, "one meal saved").toBe(1);
  expect((await api(page, "/me")).access.freeChecksLeft, "one free check spent").toBe(2);
  await sheet(page).getByRole("button", { name: /^done$/i }).click();
  await expect(UI.freeChecksNote(page)).toContainText("2");
  problems.errors.splice(0); problems.serverErrors.length = 0; // the lost answer was ours
});
