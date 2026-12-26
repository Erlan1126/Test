// Goodserving 1.0 launch audit (Dec 13, /mnt/project-files/sately/audit/launch-readiness-2026-12-13.md):
// what an App Store reviewer meets first. Consent before any AI call, no false "Unlimited", the Coach says
// it is AI, and a successful purchase never looks failed.
import { test, expect, signUpAndSetup, dismissPaywall, makePro, openPro } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const sheet = (p: Page) => p.locator("#sheet");
const coachTab = (p: Page) => p.locator("#tabs").getByRole("button", { name: /^(ai )?coach$/i });
async function send(page: Page, text: string) { await page.locator("#cmsg").fill(text); await page.locator("#csend").click(); }
function countCoach(page: Page) { const n = { v: 0 }; page.on("request", (r) => { if (/\/api\/coach\b/.test(r.url())) n.v++; }); return n; }

test("Coach with AI consent never given: asks first, and Don't allow sends nothing", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await makePro(page); // 1.1.0: chatting is Pro
  const sent = countCoach(page);
  await coachTab(page).click();
  await send(page, "What should I have for dinner?");
  await expect(sheet(page).getByRole("button", { name: /allow ai/i }), "the consent screen comes first").toBeVisible();
  await sheet(page).getByRole("button", { name: /don't allow/i }).click();
  await page.waitForTimeout(800);
  expect(sent.v, "Coach requests without consent").toBe(0);
});

test("Coach with AI turned off in You: nothing goes to the AI", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await makePro(page); // 1.1.0: chatting is Pro
  // Give consent through a meal check first, then turn AI off.
  await UI.typeMeal(page).click(); await UI.allowAi(page).click(); await sheet(page).getByRole("button", { name: /cancel|close/i }).first().click();
  await UI.tabMe(page).click();
  await page.locator("#screen #ai").click();
  // Tap the toggle the way a person does (its label), once the sheet has finished sliding up: a forced click on
  // the hidden input while the panel still moved missed it on CI (Dec 14).
  await sheet(page).locator(".panel").evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).map((a) => a.finished)));
  await expect(sheet(page).locator("#aiok")).toBeChecked();
  await sheet(page).locator("label.toggle", { has: page.locator("#aiok") }).click();
  await expect(sheet(page).locator("#aiok")).not.toBeChecked();
  await expect(UI.toast(page)).toContainText(/AI is off/i);
  await sheet(page).getByRole("button", { name: /^close$/i }).first().click();
  const sent = countCoach(page);
  await coachTab(page).click();
  await send(page, "Ideas for 30 g protein");
  await page.waitForTimeout(1000);
  expect(sent.v, "Coach requests with AI off").toBe(0);
});

test("the Coach tab says it is an AI, not a person", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await coachTab(page).click();
  await expect(page.locator("#screen")).toContainText(/\bAI\b[^.]*not a person|not a person[^.]*\bAI\b/i);
});

test("no 'Unlimited' anywhere while the server caps Pro (paywall, You, store listing)", async ({ app: page }) => {
  await signUpAndSetup(page);
  await openPro(page);
  await expect(UI.buy(page)).toBeVisible();
  await expect(sheet(page)).not.toContainText(/unlimited/i);
  await UI.maybeLater(page).click();
  await UI.tabMe(page).click();
  await expect(page.locator("#screen")).not.toContainText(/unlimited/i);
  const listing = fs.readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../store/listing.json"), "utf8");
  expect(listing.match(/[^."]*unlimited[^."]*/gi) || [], "store listing text").toEqual([]);
});

test("a purchase that went through never says it didn't, even if the server sync fails", async ({ app: page, problems }) => {
  await signUpAndSetup(page);
  await openPro(page);
  await page.route("**/api/me?refresh=1", (r) => r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "Something went wrong. Please try again." }) }));
  await UI.buy(page).click();
  await page.waitForTimeout(1500);
  const shown = (await page.locator("#toast, #sheet, .err").allInnerTexts()).join(" ");
  // The App Store took the money: anything that reads like a failure makes people buy twice or ask for a refund.
  expect(shown).not.toMatch(/didn.t go through|purchase failed|couldn.t complete|went wrong|try again/i);
  // The routed 503 is this test's setup, not a server bug.
  problems.serverErrors.length = 0;
  problems.errors = problems.errors.filter((e) => !/status of 500/.test(e));
});
