// QA, Dec 24 2026: a late "AI is not allowed" answer for the first person must not switch off the next person's AI.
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

const phonePrefs = (page: Page) => page.evaluate(() => Object.entries(localStorage).filter(([k]) => /prefs/i.test(k)).map(([, v]) => { try { return JSON.parse(v as string); } catch { return {}; } }));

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
