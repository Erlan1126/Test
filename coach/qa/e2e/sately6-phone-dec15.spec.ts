// His Dec 15 TestFlight notes (three photos): Monday notes ran "Watch" down the edge one letter per line,
// the Settings card had an empty band and hairline above Reminders, and a tall meal result floated with a gap under it.
import { test, expect, signUpAndSetup, dismissPaywall, makePro, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";
import pg from "pg";

const DB = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
const token = (p: Page) => p.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const me = async (p: Page) => (await fetch(`${SERVER}/api/me`, { headers: { authorization: `Bearer ${await token(p)}` } })).json();

test("You > Monday notes: Win, Watch and This week each read as full-width lines, never one letter per line", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await makePro(page);
  const c = new pg.Client({ connectionString: DB }); await c.connect();
  await c.query(`insert into insights (user_id, week_start, body) values ($1, current_date - 6, $2) on conflict do nothing`,
    [(await me(page)).id, JSON.stringify({ headline: "A quiet logging week with one strong day", win: "On December 12 you logged 4 meals and 89g of protein.", watch: "Only 2 of 7 days had meals logged, so the pattern is hard to read.", focus: "Log one meal a day, even a quick one." })]);
  await c.end();
  await page.reload();
  await UI.tabMe(page).click();
  await page.getByRole("button", { name: /monday notes/i }).click();
  const sheet = page.locator("#sheet .panel");
  await expect(sheet.locator("h1")).toHaveText(/quiet logging week/i);
  const width = await sheet.evaluate((e) => e.getBoundingClientRect().width);
  for (const t of [/December 12/, /Only 2 of 7 days/, /one meal a day/]) {
    const dd = sheet.locator("dd", { hasText: t });
    await expect(dd).toBeVisible();
    const w = await dd.evaluate((e) => e.getBoundingClientRect().width);
    expect(w, `${t} text is at least half the sheet wide`).toBeGreaterThan(width / 2);
  }
});

test("You > Settings: Reminders is the first row, with no empty band or hairline above it", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.tabMe(page).click();
  const first = page.locator(".y-list > .line").first();
  await expect(first).toContainText(/reminders/i);
  await expect(first, "no hairline above the first row").toHaveCSS("border-top-width", "0px");
  const gap = await first.evaluate((e) => ({ top: e.getBoundingClientRect().top - e.parentElement!.getBoundingClientRect().top }));
  expect(gap.top, "first row starts near the top of the card").toBeLessThanOrEqual(12);
});

test("a meal result taller than most of the screen docks to the bottom edge instead of floating over a gap", async ({ app: page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.addMeal(page).click();
  await UI.takePhoto(page).click();
  await UI.allowAi(page).click();
  await expect(UI.sheet(page)).toContainText(/salmon/i);
  await page.waitForTimeout(500); // the sheet's rise animation
  const r = await page.locator("#sheet .panel").evaluate((e) => { const b = e.getBoundingClientRect(); return { h: b.height, bottom: b.bottom, w: b.width, tall: e.classList.contains("tall") }; });
  if (r.h > 667 * 0.78) {
    expect(r.tall).toBe(true);
    expect(Math.round(r.bottom), "touches the bottom edge").toBe(667);
    expect(Math.round(r.w), "full width").toBe(375);
  } else expect(r.tall).toBe(false);
});
