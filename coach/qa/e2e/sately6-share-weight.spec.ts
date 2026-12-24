// "Share my week" (row 19): what is written on the picture is right. The gate never read the words inside it,
// so "NaN lb" (Design, Dec 24) went unseen. Red until fixed.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
for (const unit of ["lb", "kg"]) test(`the shared picture shows a real weight change in ${unit}, and only when asked`, async ({ app: page }) => {
  await page.addInitScript(() => { const w = window as any; w.__words = []; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (t: any, ...a: any[]) { w.__words.push(String(t)); return (f as any).call(this, t, ...a); }; });
  await signUpAndSetup(page); await dismissPaywall(page);
  const h = { authorization: `Bearer ${await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"))}`, "content-type": "application/json" };
  const day = (n: number) => page.evaluate((k) => { const d = new Date(); d.setDate(d.getDate() - k); return d.toLocaleDateString("en-CA"); }, n);
  for (const [n, lb] of [[13, 204], [6, 202], [0, 200]]) expect((await fetch(`${SERVER}/api/logs`, { method: "POST", headers: h, body: JSON.stringify({ day: await day(n), kind: "weight", amount: lb }) })).ok).toBe(true);
  for (let n = 0; n < 5; n++) expect((await fetch(`${SERVER}/api/meals`, { method: "POST", headers: h, body: JSON.stringify({ day: await day(n), quick: { name: "Chicken", protein_g: 130, fiber_g: 4, calories: 600 } }) })).ok).toBe(true);
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  if (unit === "kg") { await UI.tabMe(page).click(); await page.locator("#units").click(); await UI.sheet(page).getByText(/kilograms/i).click(); await page.keyboard.press("Escape"); await expect(UI.sheet(page)).toBeHidden(); }
  await UI.tabProgress(page).click(); await page.getByRole("button", { name: /share my week/i }).click(); await expect(UI.sheet(page)).toContainText(/show weight change/i);
  const words = () => page.evaluate(() => (window as any).__words.join(" | "));
  await expect.poll(words).toMatch(/\d/); expect(await words(), "weight stays off the picture until it is switched on").not.toMatch(/\b(lb|kg)\b/);
  await page.evaluate(() => { (window as any).__words = []; });
  // Tap the row like a person does. The input itself is one hidden pixel, so a forced click missed it while the sheet still moved.
  await UI.sheet(page).locator("label", { hasText: /show weight change/i }).click();
  await expect(UI.sheet(page).getByRole("checkbox").or(UI.sheet(page).getByRole("switch")).first()).toBeChecked();
  await expect.poll(words).toMatch(new RegExp(`\\d[\\d.]* ?${unit}\\b`)); expect(await words()).not.toMatch(/NaN|undefined|null|Infinity/);
});
