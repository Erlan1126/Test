// Real-iPhone pass on build 2612200044 (Dec 19, FINDINGS-20261220T011550-5f83.md, "Pass 3"), the app-side findings:
// 2. Progress said "2 Goal days" next to "0 of 28 days" and an unearned first-goal milestone.
// 3. A described meal was labelled "Clear view, estimated portion": photo wording with no photo.
// 4. VoiceOver read a past day as "Thursday, Thursday, December 17".
// (Finding 1, Coach claiming a log that didn't happen, is server-side: api/coach.test.mjs "L65".)
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const sheet = UI.sheet;
const token = (page: Page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const daysAgo = (n: number) => ymd(new Date(Date.now() - n * 864e5));
const post = async (page: Page, path: string, body: unknown) => {
  const r = await fetch(`${SERVER}/api${path}`, { method: "POST", headers: { authorization: `Bearer ${await token(page)}`, "content-type": "application/json" }, body: JSON.stringify(body) });
  expect(r.ok, `${path} ${r.status}`).toBe(true);
};
const stat = (page: Page, label: string) => page.locator(".stats > div", { hasText: label }).locator("b");

test("2: Goal days on Progress agrees with the streak and the 28-day count beside it", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  // Four logged days, none at the goal. The phone still remembers two of them as goal days (an older, lower goal).
  for (let i = 1; i <= 4; i++) await post(page, "/meals", { day: daysAgo(i), quick: { name: "Greek yogurt", protein_g: 23, fiber_g: 0, calories: 150 } });
  await page.evaluate((days) => {
    const k = `CapacitorStorage.prefs:${localStorage.getItem("CapacitorStorage.uid")}`;
    localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) || "{}"), goalDays: days }));
  }, [daysAgo(3), daysAgo(2)]);
  await page.reload();
  await page.locator('#tabs [data-tab="progress"]').click();
  await expect(page.locator("#screen")).toContainText("0 of 28 days");
  await expect(stat(page, "Current streak")).toHaveText("0");
  await expect(stat(page, "Goal days"), "no day in the history reaches today's goal, so none is counted").toHaveText("0");
  // A real goal day counts, once.
  await post(page, "/meals", { day: daysAgo(1), quick: { name: "Steak, eggs and a shake", protein_g: 190, fiber_g: 4, calories: 1100 } });
  await page.reload();
  await page.locator('#tabs [data-tab="progress"]').click();
  await expect(page.locator("#screen")).toContainText(/1 of 28 days|1-day streak/);
  await expect(stat(page, "Goal days")).toHaveText("1");
});

test("3: a described meal never says \"view\": there was no picture", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.addMeal(page).click(); await sheet(page).getByRole("button", { name: /describe a meal/i }).click();
  await UI.allowAi(page).click();
  await UI.mealText(page).fill("qa-clear one cup of greek yogurt"); await UI.checkIt(page).click();
  const s = sheet(page);
  await expect(s).toContainText(/not logged yet/i);
  await expect(s.locator(".range-row .pill")).toHaveText("Clear description, estimated portion");
  await expect(s).not.toContainText(/clear view/i);
});

test("4: the day heading is read once: \"Today, <date>\" today, the full date alone on a past day", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const h1 = page.locator(".sky .titlerow h1");
  const full = (n: number) => new Date(Date.now() - n * 864e5).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  await expect(h1).toHaveAttribute("aria-label", `Today, ${full(0)}`);
  await page.locator("#prev").click();
  await expect(h1).toHaveAttribute("aria-label", `Yesterday, ${full(1)}`);
  await page.locator("#prev").click();
  await expect(h1).toHaveAttribute("aria-label", full(2));
  const label = (await h1.getAttribute("aria-label"))!;
  expect(label.match(new RegExp(label.split(",")[0], "g"))!.length, "the weekday is said once").toBe(1);
});
