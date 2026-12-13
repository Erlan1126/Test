// Polish audit (Dec 13, /mnt/project-files/sately/qa/polish-audit-dec13.md): no dead ends, protein left in
// sight, a free way to log numbers, and no wall of zeros for a new user.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import type { Page } from "@playwright/test";

const sheet = (p: Page) => p.locator("#sheet");
const at = (hhmm: string, day = "2026-12-14") => new Date(`${day}T${hhmm}:00-05:00`);
async function openDescribe(page: Page) {
  await page.locator("#fab-log").click();
  await sheet(page).getByRole("button", { name: /describe it instead/i }).click();
  const allow = page.locator("#aiyes");
  if (await allow.isVisible().catch(() => false)) await allow.click();
  await expect(sheet(page).locator("textarea")).toBeVisible();
}

test("a failed meal check keeps your words: Try again resends them, Edit words brings them back", async ({ app: page, problems }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  let fail = true; let bodies: string[] = [];
  await page.route("**/api/meals", async (r) => {
    bodies.push(r.request().postData() || "");
    if (fail) return r.fulfill({ status: 503, contentType: "application/json", body: JSON.stringify({ error: "The AI is busy. Try again in a minute." }) });
    return r.continue();
  });
  await openDescribe(page);
  await sheet(page).locator("textarea").fill("grilled salmon and rice");
  await sheet(page).getByRole("button", { name: /check it/i }).click();
  await expect(sheet(page)).toContainText(/busy/i);
  await page.waitForTimeout(400); // let the sheet settle for the picture Design reviews
  await page.screenshot({ path: test.info().outputPath("ai-failure-sheet.png") });
  if (process.env.QA_SHOT_DIR) await page.screenshot({ path: `${process.env.QA_SHOT_DIR}/ai-failure-sheet-${test.info().project.name}.png` });
  // Edit words: the text is still there.
  await sheet(page).getByRole("button", { name: /edit words/i }).click();
  await expect(sheet(page).locator("textarea")).toHaveValue("grilled salmon and rice");
  await sheet(page).getByRole("button", { name: /check it/i }).click();
  await expect(sheet(page)).toContainText(/busy/i);
  // Try again: same words, and this time it works.
  fail = false;
  await sheet(page).getByRole("button", { name: /try again/i }).click();
  await expect(sheet(page).getByRole("button", { name: /^done$/i })).toBeVisible({ timeout: 15_000 });
  expect(bodies.length).toBe(3);
  expect(new Set(bodies.map((b) => JSON.parse(b).text))).toEqual(new Set(["grilled salmon and rice"]));
  problems.serverErrors.length = 0; problems.errors.splice(0); // the 503s were ours
});

test("Check it stays disabled until there are words", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await openDescribe(page);
  const go = sheet(page).getByRole("button", { name: /check it/i });
  await expect(go).toBeDisabled();
  await sheet(page).locator("textarea").fill("   ");
  await expect(go).toBeDisabled();
  await sheet(page).locator("textarea").fill("oatmeal");
  await expect(go).toBeEnabled();
});

test("Enter numbers: a free meal with no AI, offered in Log meal and when you say Not now to AI", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  let aiCalls = 0; await page.route("**/api/meals", (r) => { if (r.request().method() === "POST" && JSON.parse(r.request().postData() || "{}").text !== undefined) aiCalls++; return r.continue(); });
  // From the consent screen's Not now.
  await page.locator("#fab-log").click();
  await sheet(page).getByRole("button", { name: /describe it instead/i }).click();
  await sheet(page).getByRole("button", { name: /not now/i }).click();
  await expect(sheet(page).getByRole("button", { name: /enter numbers/i })).toBeVisible();
  await sheet(page).getByRole("button", { name: /enter numbers/i }).click();
  await sheet(page).getByLabel(/name/i).fill("Tuna sandwich");
  await sheet(page).getByLabel(/protein/i).fill("28");
  await sheet(page).getByRole("button", { name: /^(save|log it|log meal)$/i }).click();
  await expect(sheet(page)).toBeHidden();
  await expect(page.locator("#meals")).toContainText(/tuna sandwich/i);
  await expect(page.locator("#meals")).toContainText(/28 g protein/i);
  expect(aiCalls, "no AI used").toBe(0);
  // And straight from the Log meal sheet.
  await page.locator("#fab-log").click();
  await expect(sheet(page).getByRole("button", { name: /enter numbers/i })).toBeVisible();
});

test("protein left is in sight on the smallest iPhone, before and after the first meal", async ({ app: page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.clock.install({ time: at("09:00") });
  await signUpAndSetup(page); await dismissPaywall(page);
  const left = page.locator("#screen .sky .line");
  await expect(left).toContainText(/110 g protein to go/i);
  await page.locator("#easy button, .easy button").first().click();
  await expect(left).toContainText(/\d+ g protein to go|goal reached/i);
  await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300);
  const box = await left.boundingBox();
  expect(box!.y + box!.height, "visible without scrolling").toBeLessThanOrEqual(667);
});

test("Progress for a new user starts at signup: no rows of zeros for days before the account", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.locator("#tabs button").filter({ hasText: /progress/i }).click();
  await expect(page.locator("#screen")).toContainText(/progress/i);
  const rows = page.locator("#screen table tbody tr");
  expect(await rows.count(), "only days since signup").toBeLessThanOrEqual(1);
  await expect(page.locator("#screen"), "a friendly start, not empty charts").not.toContainText(/0 of 28 days/i);
});

test("Today order (spec 14): ring above the fold at SE, Meals within one scroll, protein shown once, no strength setup step", async ({ app: page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await signUpAndSetup(page); await dismissPaywall(page);
  const ring = page.locator("#screen .ring").first();
  const r = await ring.boundingBox();
  expect(r!.y + r!.height, "ring fully visible without scrolling").toBeLessThanOrEqual(667);
  const meals = page.locator("#screen").getByRole("heading", { name: /^meals$/i }).or(page.locator("#screen h2", { hasText: /^meals$/i })).first();
  const m = await meals.boundingBox();
  expect(m!.y, "Meals heading within one scroll").toBeLessThanOrEqual(667 * 2);
  await expect(page.locator('#screen .goal[data-k="protein"]'), "no protein meter: the ring is the one protein display").toHaveCount(0);
  await expect(page.locator("#screen").getByText(/get set up/i).locator("..").locator("..")).not.toContainText(/strength/i);
});
