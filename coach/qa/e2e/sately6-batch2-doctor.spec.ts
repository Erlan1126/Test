// Next big build, item 3 (frozen item 22, Design sheet 20): the summary for your doctor reads in sections
// (dose steps, side-effect patterns, weight trend, eating), built only from what was logged. No advice.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const sheet = UI.sheet;
const token = (page: Page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const dayAgo = (page: Page, n: number) => page.evaluate((k) => { const d = new Date(); d.setDate(d.getDate() - k); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }, n);
async function log(page: Page, body: Record<string, unknown>) {
  const r = await fetch(`${SERVER}/api/logs`, { method: "POST", headers: { authorization: `Bearer ${await token(page)}`, "content-type": "application/json" }, body: JSON.stringify(body) });
  expect(r.ok, `seeded ${JSON.stringify(body)}`).toBe(true);
}

test("the doctor summary shows dose steps, side-effect patterns, the weight trend and eating, and the text carries them", async ({ app: page }) => {
  await signUpAndSetup(page, { weight: "202" }); await dismissPaywall(page);
  // Three weeks at 2.5 mg, then a step-up to 5 mg a week ago. Nausea on days 2 and 3 after each early shot.
  for (const [n, mg, site] of [[27, "2.5", "Left belly"], [20, "2.5", "Right thigh"], [13, "2.5", "Left arm"], [6, "5", "Left belly"]] as const)
    await log(page, { day: await dayAgo(page, n), kind: "shot", label: `${mg} mg · ${site}` });
  for (const n of [26, 25, 19, 18, 12]) await log(page, { day: await dayAgo(page, n), kind: "symptom", label: "nausea", amount: 2 });
  for (const n of [11, 10]) await log(page, { day: await dayAgo(page, n), kind: "symptom", label: "constipation", amount: 1 });
  await log(page, { day: await dayAgo(page, 27), kind: "weight", amount: 208 });
  await log(page, { day: await dayAgo(page, 13), kind: "weight", amount: 205 });
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  await UI.tabProgress(page).click();
  await page.locator("#doc").click();
  const s = sheet(page);
  await expect(s.getByRole("heading", { level: 1 })).toHaveText(/summary for your doctor/i);
  await expect(s.locator("#doc-who")).toContainText(/Maria · Zepbound, weekly/);
  // Dose: both steps, the step-up marked, shots counted, sites listed.
  const dose = s.locator("#doc-dose");
  await expect(dose).toContainText(/2\.5 mg/); await expect(dose).toContainText(/3 shots/);
  await expect(dose).toContainText(/5 mg/); await expect(dose).toContainText(/step-up/);
  await expect(dose).toContainText(/4 doses logged/); await expect(dose).toContainText(/left belly, right thigh, left arm/);
  // Side effects: days and the pattern.
  const fx = s.locator("#doc-fx");
  await expect(fx.locator(".doc-row").first()).toContainText(/Nausea/);
  await expect(fx.locator(".doc-row").first()).toContainText(/5 days/);
  await expect(fx.locator(".doc-row").first()).toContainText(/Mostly days 2–3 after a shot/);
  await expect(fx).toContainText(/Constipation/); await expect(fx).toContainText(/2 days/);
  await expect(fx).toContainText(/not counted as symptom-free/i);
  // Weight: start to latest inside the 4 weeks, with a line.
  const wt = s.locator("#doc-wt");
  await expect(wt).toContainText(/208 → 202 lb/); await expect(wt).toContainText(/−6 lb in 4 weeks/); await expect(wt).toContainText(/3 weigh-ins/);
  await expect(wt.locator("svg")).toBeVisible();
  await expect(s).toContainText(/not a medical record/i);
  if (process.env.QA_SHOT_DIR) { await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.QA_SHOT_DIR}/batch2-doctor.png` }); await s.locator(".panel").evaluate((el) => el.scrollTo(0, 9999)); await page.waitForTimeout(300); await page.screenshot({ path: `${process.env.QA_SHOT_DIR}/batch2-doctor-2.png` }); }
  expect(await s.innerText(), "no advice in the summary").not.toMatch(/you should|we recommend|increase your dose|lower your dose/i);
  // The text for Copy and the PDF carries the same facts.
  const text = await s.locator("#doc-text").inputValue();
  expect(text).toMatch(/Dose steps: 2\.5 mg from \d{4}-\d{2}-\d{2} \(3 shots\); 5 mg from \d{4}-\d{2}-\d{2} \(1 shot, step-up\)\./);
  expect(text).toMatch(/nausea: mostly days 2–3 after a shot/);
  expect(text).toMatch(/Weight trend in this period: down about 1\.6 lb a week over 3 weigh-ins\./);
});

test("a new account's doctor summary says nothing is logged yet, with no empty sections", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.tabProgress(page).click();
  await page.locator("#doc").click();
  const s = sheet(page);
  await expect(s.getByRole("heading", { level: 1 })).toHaveText(/summary for your doctor/i);
  await expect(s.locator("#doc-dose")).toHaveCount(0);
  await expect(s.getByRole("button", { name: /share as pdf/i })).toBeVisible();
});
