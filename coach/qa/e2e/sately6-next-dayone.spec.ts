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
