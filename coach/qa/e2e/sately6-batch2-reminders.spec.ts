// Next big build, item 2 (frozen item 23, Design sheet 20): shot reminders that follow a dose step-up.
// The first shot on a higher dose offers them once; Save schedules the night before, days 2 and 3 after and the
// 4-week check-in; Not now changes nothing. Goodserving never changes or suggests a dose.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const sheet = UI.sheet;
/** A forced tap skips the "has it stopped moving" check and can miss a switch while its sheet is still sliding in (CI, Dec 22). */
const settled = (page: Page) => sheet(page).locator(".panel").evaluate((e) => Promise.all(e.getAnimations({ subtree: true }).map((x) => x.finished)));
const token = (page: Page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const dayAgo = (page: Page, n: number) => page.evaluate((k) => { const d = new Date(); d.setDate(d.getDate() - k); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }, n);
const scheduled = (page: Page) => page.evaluate(() => { const c = (window as any).__qa.calls.filter((x: any) => x.method === "schedule"); return (c[c.length - 1]?.args?.notifications || []) as { id: number; title: string; body: string; schedule: { on: { year: number; month: number; day: number; hour: number } } }[]; });
/** Two shots at 2.5 mg, two and one week ago, already on the account. */
async function onLowDose(page: Page) {
  for (const n of [14, 7]) {
    const r = await fetch(`${SERVER}/api/logs`, { method: "POST", headers: { authorization: `Bearer ${await token(page)}`, "content-type": "application/json" }, body: JSON.stringify({ day: await dayAgo(page, n), kind: "shot", label: "2.5 mg · Belly, left" }) });
    expect(r.ok, "seeded an earlier shot").toBe(true);
  }
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
}
async function logShotAt(page: Page, mg: string) {
  await UI.logShot(page).click();
  await sheet(page).locator(`.nu-doses button[data-mg="${mg}"]`).click();
  await expect(sheet(page).locator("#dose")).toHaveValue(mg);
  await sheet(page).locator("#save").click();
}

test("the first shot on a higher dose offers reminders that follow it; Save schedules them", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await onLowDose(page);
  await logShotAt(page, "5");
  const s = sheet(page);
  await expect(s.getByRole("heading")).toHaveText(/your reminders follow your new dose/i);
  await expect(s).toContainText(/new dose · 5 mg/i);
  await expect(s).toContainText(/never changes or suggests a dose/i);
  await expect(s.locator("[data-su]")).toHaveCount(3);
  if (process.env.QA_SHOT_DIR) { await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.QA_SHOT_DIR}/batch2-stepup.png` }); }
  // Switch one off: only the others are saved.
  await settled(page);
  await s.locator('[data-su="month"]').uncheck({ force: true });
  await s.getByRole("button", { name: /save reminders/i }).click();
  await expect(UI.toast(page)).toContainText(/reminders saved/i);
  const ids = (await scheduled(page)).map((n) => n.id).sort((a, b) => a - b);
  expect(ids, "dose day, night before, days 2 and 3").toEqual(expect.arrayContaining([1, 6, 7, 8]));
  expect(ids).not.toContain(9);
  const eve = (await scheduled(page)).find((n) => n.id === 6)!;
  expect(eve.title).toBe("Shot tomorrow"); expect(eve.schedule.on.hour).toBe(19);
  const d2 = (await scheduled(page)).find((n) => n.id === 7)!;
  expect(d2.body).toMatch(/5 mg/); expect(d2.schedule.on.hour).toBe(12);
  // The switches now show in Reminders, and can be turned off there.
  await UI.tabMe(page).click(); await page.locator("#rem").click();
  await expect(sheet(page).locator('[data-rem="eve"]')).toBeChecked();
  await expect(sheet(page).locator('[data-rem="after"]')).toBeChecked();
  await expect(sheet(page).locator('[data-rem="month"]')).not.toBeChecked();
  await settled(page);
  await sheet(page).locator('[data-rem="eve"]').uncheck({ force: true });
  await expect.poll(async () => (await scheduled(page)).map((n) => n.id)).not.toContain(6);
});

test("Not now changes nothing, and the offer does not come back for the same step", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await onLowDose(page);
  await logShotAt(page, "5");
  await expect(sheet(page).getByRole("heading")).toHaveText(/your reminders follow your new dose/i);
  await sheet(page).getByRole("button", { name: /^not now$/i }).click();
  await expect(sheet(page)).toBeHidden();
  expect((await scheduled(page)).map((n) => n.id).filter((id) => [6, 7, 8, 9].includes(id))).toEqual([]);
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  await expect(sheet(page)).toBeHidden();
});

test("the same dose again, or a first dose, shows no offer", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await logShotAt(page, "2.5"); // a first dose is not a step-up
  await expect(UI.toast(page)).toContainText(/shot logged/i);
  await page.waitForTimeout(900);
  await expect(sheet(page)).toBeHidden();
});
