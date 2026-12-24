// Row 32: the first day, milestone dates and goal days follow the account to a new phone.
import { test, expect, signUpAndSetup, dismissPaywall, login, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const head = async (page: Page) => ({ authorization: `Bearer ${await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"))}`, "content-type": "application/json" });
const saved = async (page: Page) => (await fetch(`${SERVER}/api/settings`, { headers: await head(page) })).json();
const post = async (page: Page, path: string, body: object) => { const r = await fetch(`${SERVER}/api${path}`, { method: "POST", headers: await head(page), body: JSON.stringify(body) }); expect(r.ok, path).toBe(true); };
const dayAt = (page: Page, n: number) => page.evaluate((k) => { const d = new Date(); d.setDate(d.getDate() + k); return d.toLocaleDateString("en-CA"); }, n);
const short = (page: Page, day: string) => page.evaluate((d) => new Date(d + "T12:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" }), day);
const newPhone = (page: Page) => page.evaluate(() => { localStorage.clear(); localStorage.setItem("introSeen", "1"); });
const put = async (page: Page, set: object) => { const r = await fetch(`${SERVER}/api/settings`, { method: "PUT", headers: await head(page), body: JSON.stringify({ rev: (await saved(page)).rev, set }) }); expect(r.ok).toBe(true); };

test("a new phone keeps the day count, old milestones with their dates, and old goal days", async ({ app: page }) => {
  const address = await signUpAndSetup(page); await dismissPaywall(page); await page.waitForTimeout(1200);
  const first = await dayAt(page, -99), streak = await dayAt(page, -80);
  await post(page, "/logs", { day: first, kind: "water", amount: 8 });
  for (const back of [-1, -2, -3, -4]) await post(page, "/meals", { day: await dayAt(page, back), quick: { name: "Soup", protein_g: 10, fiber_g: 1, calories: 90 } }); // the goal-day card waits for a few days with food
  await put(page, { earned: { "first-meal": first, "streak-7": streak }, goalDays: [await dayAt(page, -86), streak] });
  await newPhone(page); await login(page, address); await expect(UI.tabToday(page)).toBeVisible();
  await UI.tabMe(page).click(); await expect(page.locator("#day-count")).toHaveText("Day 100");
  await UI.tabProgress(page).click();
  const s = page.locator("#screen");
  await expect(s).toContainText("7-day streak"); await expect(s).toContainText(`Earned ${await short(page, streak)}`);
  await expect(s.locator(".stats").filter({ hasText: "Goal days" })).toContainText(/2\s*Goal days/);
  await expect(UI.sheet(page)).toBeHidden(); // nothing old is celebrated again
});

test("a goal day reached here is kept on the account, and taken back when the meal is removed", async ({ app: page }) => {
  await signUpAndSetup(page, { goal: undefined }); await dismissPaywall(page); await page.waitForTimeout(1200);
  const day = await dayAt(page, 0);
  await post(page, "/meals", { day, quick: { name: "Big plate", protein_g: 250, fiber_g: 1, calories: 900 } });
  await page.reload(); await expect(page.locator("#meals")).toContainText("Big plate");
  await expect.poll(async () => (await saved(page)).settings.goalDays).toEqual([day]);
  expect((await saved(page)).settings.earned["protein-1"]).toBe(day);
  const id = (await (await fetch(`${SERVER}/api/day?day=${day}`, { headers: await head(page) })).json()).meals[0].id;
  expect((await fetch(`${SERVER}/api/meals/${id}`, { method: "DELETE", headers: await head(page) })).ok).toBe(true);
  await page.reload(); await expect(page.locator("#meals")).not.toContainText("Big plate");
  await expect.poll(async () => (await saved(page)).settings.goalDays ?? []).toEqual([]);
  let puts = 0; page.on("request", (r) => { if (r.method() === "PUT" && /settings/.test(r.url())) puts++; });
  await UI.tabMe(page).click(); await UI.tabToday(page).click(); await page.waitForTimeout(2500);
  expect(puts, "the two sides agree, so nothing keeps being sent").toBe(0);
});

test("a server that doesn't know the first day yet: the count still starts at the earliest day the app knows", async ({ app: page }) => {
  await page.route("**/api/me", async (r) => { if (r.request().method() !== "GET") return r.fallback(); const a = await r.fetch(); const j = await a.json(); delete j.firstDay; await r.fulfill({ response: a, json: j }); });
  await signUpAndSetup(page); await dismissPaywall(page);
  await post(page, "/logs", { day: await dayAt(page, -9), kind: "water", amount: 8 });
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  await UI.tabMe(page).click(); await expect(page.locator("#day-count")).toHaveText("Day 10");
});
