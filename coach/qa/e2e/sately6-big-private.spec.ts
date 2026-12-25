// Saved days and Coach chats are kept in files left out of iCloud Backup (Apple 5.1.3(ii), the launch check's advice of
// Dec 24). An update moves what is already on the phone, and nothing may get lost on the way.
import type { Page } from "@playwright/test";
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";

const HEALTH = "outbox|shots|me|day|days|note|chat|hist";
const keys = (page: Page, place: string) => page.evaluate(([p, h]) => Object.keys(localStorage).filter((k) => new RegExp(`^${p}\\.(${h}):`).test(k)).sort(), [place, HEALTH]);
const chat = (page: Page, place: string, text?: string) => page.evaluate(([p, t]) => {
  const k = `${p}.chat:${localStorage.getItem("CapacitorStorage.uid")}`;
  if (t) localStorage.setItem(k, JSON.stringify([{ role: "user", text: t, at: Date.now() }]));
  return localStorage.getItem(k);
}, [place, text ?? ""]);

test("what a person logs is never in the part of the phone that gets backed up", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.easyLog(page, /protein shake/i).click(); await page.waitForTimeout(800);
  await UI.tabProgress(page).click(); await page.waitForTimeout(1200);
  const kept = await keys(page, "Private");
  for (const k of ["me", "day", "days", "hist"]) expect(kept.some((x) => x.startsWith(`Private.${k}:`)), k).toBe(true);
  expect(await keys(page, "CapacitorStorage")).toEqual([]);
});

test("an update moves the old data once, also without internet, and a newer save wins", async ({ app: page, context }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.easyLog(page, /protein shake/i).click(); await page.waitForTimeout(1000);
  const left = await page.locator("#screen").innerText();
  await chat(page, "Private", "How much protein is in lentils?");
  // Back to where the older version kept everything.
  await page.evaluate(() => { for (const k of Object.keys(localStorage).filter((x) => x.startsWith("Private."))) { localStorage.setItem(k.replace("Private.", "CapacitorStorage."), localStorage.getItem(k)!); localStorage.removeItem(k); } });
  await page.route("**/api/**", (r) => r.abort("internetdisconnected"));
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  const grams = /(\d+)\s*g\s+(?:to go|left)/i;
  await expect.poll(async () => grams.exec(await page.locator("#screen").innerText())?.[1]).toBe(grams.exec(left)?.[1]);
  await page.locator('#tabs [data-tab="coach"]').click();
  await expect(page.getByText("How much protein is in lentils?")).toBeVisible();
  expect(await chat(page, "Private")).toContain("lentils"); expect(await chat(page, "CapacitorStorage")).toBeNull();
  // An old copy that comes back (a restored backup) never lands on top of the newer one.
  await chat(page, "CapacitorStorage", "An old question");
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible(); await page.locator('#tabs [data-tab="coach"]').click();
  await expect(page.getByText("How much protein is in lentils?")).toBeVisible(); await expect(page.getByText("An old question")).toHaveCount(0);
});

test("a full phone still keeps the day", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.evaluate(() => { (window as any).__qa.privateFull = true; });
  await UI.easyLog(page, /protein shake/i).click(); await page.waitForTimeout(1000);
  expect((await keys(page, "CapacitorStorage")).some((k) => /\.days:/.test(k))).toBe(true);
  expect((await keys(page, "Private")).some((k) => /\.days:/.test(k)), "no older copy that would win later").toBe(false);
});

test("deleting the account leaves nothing in either place", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.easyLog(page, /protein shake/i).click(); await page.waitForTimeout(800); await chat(page, "Private", "Hello");
  await UI.tabMe(page).click(); await UI.deleteAccount(page).click();
  await UI.sheet(page).getByRole("button", { name: /delete everything/i }).click();
  await expect(UI.getStarted(page)).toBeAttached(); await page.waitForTimeout(500);
  expect(await keys(page, "Private")).toEqual([]); expect(await keys(page, "CapacitorStorage")).toEqual([]);
});
