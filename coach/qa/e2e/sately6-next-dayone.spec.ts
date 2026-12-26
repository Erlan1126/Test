// Next update item 35 (Auditor walk-through 9): You said "Day 1 on your plan" while Progress showed weeks of weigh-ins.
// The day count now starts where Progress starts: the earliest of first open, first weigh-in and first logged day.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";

test("a weigh-in from 10 days ago makes You say Day 11, like Progress", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const t = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
  const day = await page.evaluate(() => { const x = new Date(); x.setDate(x.getDate() - 10); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; });
  const r = await fetch(`${SERVER}/api/logs`, { method: "POST", headers: { authorization: `Bearer ${t}`, "content-type": "application/json" }, body: JSON.stringify({ day, kind: "weight", amount: 220 }) });
  expect(r.ok).toBe(true);
  await page.reload();
  await UI.tabMe(page).click();
  await expect(page.locator("#screen .stats")).toContainText("Day 11");
});

// Item 31 (Auditor walk-through 5): "Easy protein" showed twice, as the focus card's button and as its own row.
test("a gentle day's focus names easy protein once: the foods sit once in Quick add, cool ones first, with no second button", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.feeling(page, /queasy/i).click();
  const focus = page.locator("#screen .card.focus");
  await expect(focus).toContainText(/go gentle/i);
  await expect(page.locator("#focus-act")).toHaveCount(0);
  await expect(page.locator("#screen .card.easy")).toHaveCount(1);
  // Big update: usuals and easy protein are one row under Meals; a gentle day puts the cool, easy foods first.
  await expect(page.locator("#screen .card.easy [data-easy]").first()).toContainText(/yogurt|shake|cottage/i);
});

// The Samsung tester (Dec 24): "Day 4 with Goodserving" on an account 31 days old, because the phone was only 4 days old.
test("You counts from the first logged day on a newer phone, without opening Progress, and offline too", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.tabMe(page).click();
  await expect(page.locator("#day-count"), "a new account").toHaveText("Day 1");
  const back = (n: number) => page.evaluate((k) => { const x = new Date(); x.setDate(x.getDate() - k); return x.toLocaleDateString("en-CA"); }, n);
  const t = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token")), day = await back(30), since = await back(3);
  const r = await fetch(`${SERVER}/api/meals`, { method: "POST", headers: { authorization: `Bearer ${t}`, "content-type": "application/json" }, body: JSON.stringify({ day, quick: { name: "Turkey wrap", protein_g: 34, fiber_g: 4, calories: 400 } }) });
  expect(r.ok).toBe(true);
  await page.evaluate((s) => { const k = Object.keys(localStorage).find((x) => /^CapacitorStorage\.prefs:/.test(x))!; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)!), since: s })); }, since);
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  await UI.tabMe(page).click();
  await expect(page.locator("#day-count")).toHaveText("Day 31");
  await page.route(`${SERVER}/api/**`, (x) => x.abort("internetdisconnected"));
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  await UI.tabMe(page).click();
  await expect(page.locator("#day-count"), "no signal").toHaveText("Day 31");
});
