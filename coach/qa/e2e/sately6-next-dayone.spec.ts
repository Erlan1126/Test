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
test("a gentle day's focus names easy protein once: the row sits right under it, with no second button", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.feeling(page, /queasy/i).click();
  const focus = page.locator("#screen .card.focus");
  await expect(focus).toContainText(/go gentle/i);
  await expect(page.locator("#focus-act")).toHaveCount(0);
  await expect(page.locator("#screen .card.easy:not(.usual)")).toHaveCount(1);
  // The next card on the screen after the focus card is the Easy protein row.
  const next = await page.evaluate(() => { const cards = [...document.querySelectorAll("#screen .card")]; const i = cards.findIndex((c) => c.classList.contains("focus")); return cards[i + 1]?.className || ""; });
  expect(next).toMatch(/\beasy\b/);
});
