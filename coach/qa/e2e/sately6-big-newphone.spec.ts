// Next big update, row 8: what a person set up comes with them to a new phone. Red until it is built (QA, Dec 24).
// Coach chat and progress photos stay on the phone on purpose, so they are not here.
import { test, expect, signUpAndSetup, dismissPaywall, login, SERVER } from "./fixtures";
import { UI, settled } from "./ui";
import type { Page } from "@playwright/test";
const newPhone = async (page: Page, address: string) => { await page.evaluate(() => { localStorage.clear(); localStorage.setItem("introSeen", "1"); }); await login(page, address); await expect(UI.tabToday(page)).toBeVisible(); };
const seg = (page: Page, name: RegExp) => UI.sheet(page).getByText(name).first();
const close = async (page: Page) => { await page.keyboard.press("Escape"); await expect(UI.sheet(page)).toBeHidden(); };

test("dose schedule, units, reminders and usual foods move to a new phone", async ({ app: page }) => {
  const address = await signUpAndSetup(page); await dismissPaywall(page);
  const h = { authorization: `Bearer ${await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"))}`, "content-type": "application/json" };
  const day = await page.evaluate(() => new Date().toLocaleDateString("en-CA"));
  expect((await fetch(`${SERVER}/api/meals`, { method: "POST", headers: h, body: JSON.stringify({ day, quick: { name: "Lentil soup", protein_g: 18, fiber_g: 9, calories: 260 } }) })).ok).toBe(true);
  await page.reload(); await UI.editMeal(page, /lentil soup/).click(); await UI.sheet(page).locator("#star").click(); await expect(UI.toast(page)).toContainText(/pinned/i); await close(page);
  await UI.tabMe(page).click(); await UI.tabToday(page).click();
  await expect(page.locator(".easy.usual [data-usual]").first()).toContainText(/lentil soup/i);
  await UI.tabMe(page).click();
  await page.locator("#units").click(); await seg(page, /kilograms/i).click(); await expect(page.locator("#units")).toContainText("kg"); await close(page);
  await page.locator("#rem").click(); await UI.sheet(page).locator('[data-rem="weigh"]').uncheck({ force: true }); await close(page);
  await page.locator("#plan").click(); await UI.sheet(page).locator("#sched").click(); await expect(UI.sheet(page).locator("#s-days")).toBeAttached(); await settled(page);
  await UI.sheet(page).locator('input[name="smode"][value="days"]').check({ force: true });
  for (const d of [1, 4]) await UI.sheet(page).locator(`input[name="sday"][value="${d}"]`).check({ force: true });
  await UI.sheet(page).locator("#s-save").click(); await expect(UI.toast(page)).toContainText(/dose schedule/i);
  const schedule = async () => { await UI.tabToday(page).click(); await UI.tabMe(page).click(); await page.locator("#plan").click(); const t = await UI.sheet(page).locator("#sched-l").innerText(); await page.keyboard.press("Escape"); await expect(UI.sheet(page)).toBeHidden(); return t; };
  await page.waitForTimeout(1200); const was = await schedule(); expect(was, "saved on the old phone").toMatch(/mon.*thu/i);
  await newPhone(page, address);
  await expect.soft(page.locator(".easy.usual [data-usual]").filter({ hasText: /lentil soup/i }).first(), "usual foods").toBeVisible();
  await UI.tabMe(page).click();
  await expect.soft(page.locator("#units"), "units").toContainText("kg");
  expect.soft(await schedule(), "dose schedule").toBe(was);
  await page.locator("#rem").click(); await expect.soft(UI.sheet(page).locator('[data-rem="weigh"]'), "reminder switched off").not.toBeChecked();
});

test("an app from before this update can still save the plan, and wipes nothing", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const t = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token")), h = { authorization: `Bearer ${t}`, "content-type": "application/json" };
  const before = await (await fetch(`${SERVER}/api/me`, { headers: h })).json();
  // Exactly what 1.1.0 sends: no schedule, units, reminders or usuals.
  const r = await fetch(`${SERVER}/api/me`, { method: "PUT", headers: h, body: JSON.stringify({ name: before.name, medication: before.medication, proteinGoal: 95, fiberGoal: before.fiberGoal, waterGoal: before.waterGoal, goalWeight: before.goalWeight, medStatus: before.medStatus }) });
  expect(r.ok).toBe(true);
  const after = await (await fetch(`${SERVER}/api/me`, { headers: h })).json();
  expect(after.proteinGoal).toBe(95);
  for (const k of Object.keys(before)) if (!["proteinGoal", "access"].includes(k)) expect.soft(after[k], `${k} is unchanged`).toEqual(before[k]);
});

test("a food that says Pinned really is among the usuals (easy protein foods too)", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.easyLog(page, /protein shake/i).click();
  await UI.editMeal(page, /protein shake/).click(); const star = UI.sheet(page).locator("#star");
  if (!(await star.count())) return; // not offering it for these foods is fine too
  await star.click(); await page.waitForTimeout(500);
  test.skip(!/^pinned$/i.test((await star.innerText()).trim()), "it does not claim to be pinned");
  await close(page); await page.reload();
  await expect(page.locator("#screen [data-usual]").filter({ hasText: /protein shake/i }).first()).toBeVisible();
});
