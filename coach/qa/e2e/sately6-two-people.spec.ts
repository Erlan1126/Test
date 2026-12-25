// Two people, one phone, app never closed: after a log out nothing of the first person shows to, or acts on, the next one.
import { test, expect, signUpAndSetup, dismissPaywall, makePro } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";
const tab = (page: Page, n: string) => page.locator("#tabs").getByText(n, { exact: true }).click();
const logOut = async (page: Page) => { await tab(page, "You"); await UI.logOut(page).click(); await expect(page.getByRole("button", { name: /get started/i })).toBeVisible(); };
/** Another person signs up without the app being closed. */
const second = async (page: Page) => {
  await UI.getStarted(page).click(); await UI.nameField(page).fill("Second"); await UI.emailField(page).fill(`second-${Date.now()}@example.com`); await UI.passwordField(page).fill("correct horse 9"); await UI.createAccount(page).click();
  await UI.medicineSelect(page).selectOption("Zepbound"); await UI.next(page).click(); await UI.weightNow(page).fill("200"); await UI.goalWeight(page).fill("160"); await UI.next(page).click(); await UI.confirmProtein(page).click();
  await page.getByRole("button", { name: /not now/i }).first().click(); await UI.shareNo(page).click(); await expect(UI.tabToday(page)).toBeVisible(); await dismissPaywall(page);
};
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
/** Holds one kind of request until release(), then answers it with `reply`. */
async function hold(page: Page, url: RegExp, reply: { status?: number; json: any }) {
  let release!: () => void; const gate = new Promise<void>((ok) => (release = ok)); let asked = 0, done = 0;
  await page.route(url, async (r) => { if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors }); if (asked++) return r.fallback(); await gate; await r.fulfill({ status: reply.status ?? 200, json: reply.json, headers: cors }).catch(() => {}); done++; });
  return { release, asked: () => asked, done: () => done };
}
const phone = (page: Page) => page.evaluate(() => JSON.stringify(Object.entries(localStorage)));

test("after a log out, the next person never sees the last person's charts", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.route(/\/api\/summary/, async (r) => { const res = await r.fetch(), b = await res.json(); b.days = b.days.map((d: any, i: number) => ({ ...d, protein_g: i > b.days.length - 6 ? 140 : 0 })); await r.fulfill({ response: res, json: b }); });
  await page.reload(); await tab(page, "Progress"); await expect(page.locator(".grid28")).toBeVisible();
  await tab(page, "You"); await UI.logOut(page).click(); await expect(page.getByRole("button", { name: /get started/i })).toBeVisible();
  await page.unroute(/\/api\/summary/);
  await page.route(/\/api\/summary/, async (r) => { await new Promise((ok) => setTimeout(ok, 25000)); await r.continue().catch(() => {}); });
  await second(page); // the server is still silent about their days
  await tab(page, "Progress");
  let max = 0; for (let i = 0; i < 20; i++) { max = Math.max(max, await page.locator(".grid28 .hit").count()); await page.waitForTimeout(100); }
  expect(max, "the last person's goal days on the next person's Progress").toBe(0);
});

test("a Coach answer that comes after the log out never lands in the next person's chat", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await makePro(page); await page.reload(); await expect(page.locator("#meals")).toBeVisible();
  const h = await hold(page, /\/api\/coach$/, { json: { reply: "SECRET ANSWER about your shot", meal: null } });
  await tab(page, "Coach"); await page.locator("#cmsg").fill("What should I eat tonight?"); await page.locator("#cmsg").press("Enter");
  const allow = page.locator("#sheet").getByRole("button", { name: /^allow/i }); await allow.click({ timeout: 4000 }).catch(() => {});
  await expect.poll(h.asked).toBe(1);
  await logOut(page); await second(page); await tab(page, "Coach"); await expect(page.locator("#cmsg")).toBeVisible();
  h.release(); await expect.poll(h.done).toBe(1); await page.waitForTimeout(500);
  await expect(page.locator("#screen")).not.toContainText(/SECRET ANSWER|What should I eat|couldn't reach/);
  await expect(page.locator("#screen")).toContainText("Hi Second");
  expect(await phone(page)).not.toContain("SECRET ANSWER");
});

test("the first person's Monday note never shows to the next one, and isn't saved under their name", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const h = await hold(page, /\/api\/insights\/latest/, { json: { insight: { headline: "SECRET NOTE", win: "x", watch: "y", focus: "z", week_start: new Date().toISOString().slice(0, 10) } } });
  await page.reload(); await expect(page.locator("#meals")).toBeVisible(); await expect.poll(h.asked).toBeGreaterThan(0);
  await logOut(page); await second(page);
  h.release(); await expect.poll(h.done).toBe(1); await page.waitForTimeout(500);
  await tab(page, "Progress"); await page.waitForTimeout(800); await expect(page.locator("#screen")).not.toContainText("SECRET NOTE");
  expect(await phone(page)).not.toContain("SECRET NOTE");
});

test("a late \"please log in\" answer for the first person doesn't log the next one out", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const h = await hold(page, /\/api\/insights\/latest/, { status: 401, json: { error: "Please log in." } });
  await page.reload(); await expect(page.locator("#meals")).toBeVisible(); await expect.poll(h.asked).toBeGreaterThan(0);
  await logOut(page); await second(page);
  h.release(); await expect.poll(h.done).toBe(1); await page.waitForTimeout(500);
  await expect(UI.tabToday(page)).toBeVisible(); await expect(page.getByRole("button", { name: /get started/i })).toHaveCount(0);
  expect(await page.evaluate(() => !!localStorage.getItem("CapacitorStorage.token"))).toBe(true);
});

test("a save still running at log out never shows its food to the next person", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const h = await hold(page, /\/api\/meals$/, { json: { id: "999999", name: "SECRET SHAKE", protein_g: 30, fiber_g: 1, calories: 160 } });
  await UI.easyLog(page, /protein shake/i).click(); await expect.poll(h.asked).toBe(1);
  await logOut(page); await second(page); await expect(page.locator("#meals")).toBeVisible();
  await expect(page.locator("#meals")).not.toContainText(/protein shake/i);
  await tab(page, "Progress");
  h.release(); await expect.poll(h.done).toBe(1); await page.waitForTimeout(500);
  await expect(page.locator("h1", { hasText: "Progress" })).toBeVisible(); // and it doesn't jump back to Today
  await tab(page, "Today"); await expect(page.locator("#meals")).not.toContainText(/shake/i);
});

test("log out stops every reminder, and the email typed before isn't offered to the next person", async ({ app: page }) => {
  await page.goto("/"); await UI.getStarted(page).click(); await UI.emailField(page).fill("first@example.com"); await page.locator("#back").click();
  await signUpAndSetup(page); await dismissPaywall(page); await logOut(page);
  await UI.getStarted(page).click(); await expect(UI.emailField(page)).toHaveValue("");
  const ids = await page.evaluate(() => { const c = (window as any).__qa.calls.filter((x: any) => x.plugin === "LocalNotifications" && x.method === "cancel"); return JSON.stringify(c[c.length - 1]); });
  for (const id of [1, 4, 5, 6, 9, 11, 17, 21, 31]) expect(ids).toMatch(new RegExp(`"id":${id}[^0-9]`));
});

test("deleting the account takes every saved day off the phone", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await UI.easyLog(page, /protein shake/i).click(); await page.waitForTimeout(500); await page.reload(); await expect(page.locator("#meals")).toContainText(/protein shake/i);
  await tab(page, "You"); await UI.deleteAccount(page).click(); await page.locator("#sheet #confirm").click();
  await expect(page.getByText("Account deleted")).toBeVisible(); await expect(page.getByRole("button", { name: /get started/i })).toBeVisible();
  await page.waitForTimeout(300); expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /:\d|:[0-9a-f]{8}-/.test(k)))).toEqual([]);
  expect(await phone(page)).not.toMatch(/protein shake/i);
});

test("a late \"AI is off\" answer for the first person leaves the next person's yes alone", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await makePro(page); await page.reload(); await expect(page.locator("#meals")).toBeVisible();
  const h = await hold(page, /\/api\/coach$/, { status: 403, json: { error: "Turn on AI in You to use this.", code: "ai_consent" } });
  await tab(page, "Coach"); await page.locator("#cmsg").fill("What should I eat tonight?"); await page.locator("#cmsg").press("Enter");
  await page.locator("#sheet").getByRole("button", { name: /^allow/i }).click({ timeout: 4000 }).catch(() => {});
  await expect.poll(h.asked).toBe(1);
  await logOut(page); await second(page);
  // the next person says yes to AI
  await tab(page, "You"); await page.locator("#screen").getByRole("button", { name: /AI and privacy/i }).click();
  await page.locator("#sheet label.toggle:has(#aiok)").click(); await expect(UI.toast(page)).toContainText("AI is on");
  h.release(); await expect.poll(h.done).toBe(1); await page.waitForTimeout(500);
  await UI.closeSheet(page).click(); await expect(page.locator("#sheet")).toBeHidden();
  await page.locator("#screen").getByRole("button", { name: /AI and privacy/i }).click();
  await expect(page.locator("#sheet #aiok"), "their AI is still on").toBeChecked();
});

test("AI switched off just before a log out never switches the next person's AI off", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const aiSwitch = page.locator("#sheet label.toggle:has(#aiok)"), open = () => page.locator("#screen").getByRole("button", { name: /AI and privacy/i }).click();
  const pending = () => page.evaluate(() => Object.entries(localStorage).filter(([k]) => /prefs/i.test(k)).map(([, v]) => JSON.parse(v as string)?.consentPending ?? null));
  await tab(page, "You"); await open(); await aiSwitch.click(); await expect(UI.toast(page)).toContainText("AI is on");
  const h = await hold(page, /\/api\/consent$/, { status: 429, json: { error: "Slow down." } });
  await aiSwitch.click(); await expect.poll(h.asked).toBe(1);
  await UI.closeSheet(page).click(); await expect(page.locator("#sheet")).toBeHidden();
  await logOut(page); await second(page);
  h.release(); await expect.poll(h.done).toBe(1); await page.waitForTimeout(600);
  expect((await pending()).filter((v) => v === false), "nobody's phone waits to switch AI off").toEqual([]);
});
