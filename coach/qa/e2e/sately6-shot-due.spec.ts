// Dec 25: GitHub's pretend iPhone showed "Shot today" on the widget of someone who never logged a shot. Today's focus card
// said "It's shot day" to the same person, and every day to someone whose shot day had passed. The app may only say a
// shot is due on the day it is known to be due.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import type { Page } from "@playwright/test";

const widget = (p: Page) => p.evaluate(() => { const w = (window as any).__qa.widget; return w ? JSON.parse(w) : null; });
const shot = async (page: Page, daysAgo: number) => {
  const token = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
  const day = await page.evaluate((n) => { const d = new Date(); d.setHours(12); d.setDate(d.getDate() - n); return d.toLocaleDateString("en-CA"); }, daysAgo);
  const r = await fetch(`${SERVER}/api/logs`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ day, kind: "shot", label: "Belly, left" }) });
  expect(r.ok).toBe(true);
};
const today = async (page: Page) => {
  await signUpAndSetup(page, { medication: "Zepbound" }); await dismissPaywall(page);
};
// With the setup list open the focus card skips the shot, so put the list away first, as people do.
const hideList = async (page: Page) => {
  await page.locator("#cl-close").click(); await expect(page.locator("#checklist")).toHaveCount(0);
  await page.reload(); await expect(page.locator("#screen .card.focus")).toBeVisible(); await expect(page.locator("#checklist")).toHaveCount(0);
};

test("no shot logged: neither Today nor the widget says it's shot day", async ({ app: page }) => {
  await today(page); await hideList(page);
  await expect(page.locator("#screen .card.focus")).toBeVisible();
  await expect(page.locator("#screen .card.focus")).not.toContainText(/shot day/i);
  await expect.poll(async () => (await widget(page))?.doseKind).toBe("none");
});

test("a shot day that has passed: Today says how long it has been, not that today is shot day", async ({ app: page }) => {
  await today(page); await shot(page, 10); await page.reload(); await hideList(page);
  await expect(page.getByText("10 days since your last shot")).toBeVisible();
  await expect(page.locator("#screen .card.focus")).not.toContainText(/shot day/i);
  await expect.poll(async () => (await widget(page))?.doseKind).toBe("none");
});

test("on the shot day itself, both still say so", async ({ app: page }) => {
  await today(page); await shot(page, 7); await page.reload();
  await expect(page.locator("#screen .card.focus")).toContainText("It's shot day");
  await expect.poll(async () => (await widget(page))?.nextDoseDay).toBe(await page.evaluate(() => new Date().toLocaleDateString("en-CA")));
});

test("a long gap: Today says to ask the prescriber or pharmacist, not that today is shot day", async ({ app: page }) => {
  await today(page); await shot(page, 24); await page.reload();
  await expect(page.locator("#screen .card.focus")).toContainText("No shot logged for 24 days");
  await expect.poll(async () => (await widget(page))?.doseKind).toBe("none");
});
