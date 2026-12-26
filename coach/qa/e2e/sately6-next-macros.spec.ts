// His Dec 17 rule (review of the next update): nobody types nutrition numbers ("I can put I ate a bag of Doritos
// with 0 grams of sugar"). A person enters only how much they ate; protein, fiber, calories, carbs, fat and sugar
// come from the food database, a nutrition label photo or the AI estimate, scaled to that amount. Edit meal
// changes the name, the time and the amount. The time a meal was eaten still moves without changing its day.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const sheet = UI.sheet;
const dayOf = async (page: Page) => {
  const t = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
  const day = await page.evaluate(() => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; });
  return (await fetch(`${SERVER}/api/day?day=${day}`, { headers: { authorization: `Bearer ${t}` } })).json();
};
const NUMBER_FIELDS = 'input[name="protein_g"], input[name="fiber_g"], input[name="calories"], input[name="carbs_g"], input[name="fat_g"], input[name="sugar_g"]';

test("Log a meal has no way to type numbers; a label photo is read as printed and logged by the grams eaten", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.addMeal(page).click();
  const s = sheet(page);
  await expect(s.getByRole("button", { name: /enter numbers/i })).toHaveCount(0);
  await expect(s.locator("#lab .ai-tag"), "reading a label uses the AI, so it says so").toHaveCount(1);
  await s.getByRole("button", { name: /^scan a label/i }).click();
  await UI.allowAi(page).click();
  await expect(s.getByRole("heading", { name: /from your label/i })).toBeVisible({ timeout: 10000 });
  await expect(s.locator(NUMBER_FIELDS), "no field takes a nutrition number").toHaveCount(0);
  await expect(s.locator(".stats b").first()).toHaveText("1 g");
  await s.locator("#pname").fill("Hot cocoa mix");
  await s.locator('.units [data-u="g"]').click();
  await expect(s.locator("#amt"), "starts at one printed serving").toHaveValue("20");
  await s.locator("#amt").fill("40");
  await expect(s.locator(".label-rows")).toContainText("30 g"); // carbs: 15 g a serving, two servings
  await s.locator("#log").click();
  await expect(page.locator("#sheet")).toBeHidden();
  await expect.poll(async () => (await dayOf(page)).meals.length).toBe(1);
  const d = await dayOf(page);
  expect(d.meals[0]).toMatchObject({ name: "Hot cocoa mix", protein_g: 2, fiber_g: 2, calories: 160, carbs_g: 30, fat_g: 4, sugar_g: 24 });

  // Edit meal: the amount in the same unit, and every number follows it. Nothing else can be typed.
  await page.getByRole("button", { name: "Edit Hot cocoa mix" }).click();
  const e = sheet(page);
  await expect(e.locator(NUMBER_FIELDS)).toHaveCount(0);
  await expect(e.locator("#ma")).toHaveValue("40");
  await expect(e.locator(".edit-amount .unit")).toHaveText("g");
  await e.locator("#ma").fill("20");
  await expect(e.locator(".stats b").nth(2)).toHaveText("80");
  await e.getByRole("button", { name: /^save$/i }).click();
  await expect(page.locator("#sheet")).toBeHidden();
  await expect.poll(async () => (await dayOf(page)).meals[0].calories).toBe(80);
  expect((await dayOf(page)).meals[0]).toMatchObject({ protein_g: 1, carbs_g: 15, fat_g: 2, sugar_g: 12 });
  await page.getByRole("button", { name: "Edit Hot cocoa mix" }).click();
  await expect(sheet(page).locator("#ma"), "the new amount is remembered").toHaveValue("20");
});

test("a photo meal changes by portion, never by typed numbers", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.addMeal(page).click(); await UI.takePhoto(page).click(); await UI.allowAi(page).click();
  const s = sheet(page);
  await expect(s).toContainText(/salmon/i, { timeout: 15000 });
  await s.getByRole("button", { name: /change the amount/i }).click();
  await expect(s.locator(NUMBER_FIELDS)).toHaveCount(0);
  await expect(s.locator('.portion [aria-checked="true"]')).toHaveText("As logged");
  await s.locator('.portion [data-k="1.5"]').click();
  await expect(s.locator(".stats b").nth(2)).toHaveText("810"); // 540 calories, one and a half times
  await s.getByRole("button", { name: /^save$/i }).click();
  await expect(page.locator("#sheet")).toBeHidden();
  await expect.poll(async () => (await dayOf(page)).meals[0]?.calories).toBe(810);
  expect((await dayOf(page)).meals[0]).toMatchObject({ protein_g: 57, fiber_g: 12 });
});

test("a meal's time can be changed: it reorders on Today and stays on its day; older apps' edits leave extras alone", async ({ app: page }) => {
  // In the first minutes after midnight, 00:05 is not the earliest time yet (GitHub ran this at 12:03 AM, Dec 25). Wait it out.
  const ny = () => { const [h, m] = new Date().toLocaleTimeString("en-GB", { timeZone: "America/New_York" }).split(":").map(Number); return h * 60 + m; };
  if (ny() < 6) { test.setTimeout(8 * 60_000); while (ny() < 6) await new Promise((r) => setTimeout(r, 5000)); }
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.easyLog(page, /protein shake/i).click();
  await expect(page.locator("#sheet")).toBeHidden();
  await UI.easyLog(page, /greek yogurt/i).click();
  await expect(page.locator("#sheet")).toBeHidden();
  await expect.poll(async () => (await dayOf(page)).meals.length).toBe(2);
  const first = (await dayOf(page)).meals;
  const lastName = first[1].name;
  // The one logged last says it was eaten at 00:05, so it comes first.
  await page.getByRole("button", { name: `Edit ${lastName}` }).click();
  await expect(sheet(page).locator("#mt")).toHaveValue(/^\d\d:\d\d$/);
  await sheet(page).locator("#mt").fill("00:05");
  await sheet(page).getByRole("button", { name: /^save$/i }).click();
  await expect(page.locator("#sheet")).toBeHidden();
  const d = await dayOf(page);
  expect(d.meals.map((m) => m.name)).toEqual([lastName, first[0].name]);
  const at = new Date(d.meals[0].created_at);
  expect([at.getHours(), at.getMinutes()]).toEqual([0, 5]);
  await expect(page.locator("#meals .meal").first()).toContainText(lastName);

  // An edit the way 1.0 sends it (no extras, no time) changes only what it sends.
  const t = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
  const id = d.meals[0].id;
  const put = (body) => fetch(`${SERVER}/api/meals/${id}`, { method: "PUT", headers: { authorization: `Bearer ${t}`, "content-type": "application/json" }, body: JSON.stringify(body) });
  expect((await put({ name: lastName, protein_g: 30, fiber_g: 0, calories: 0, carbs_g: 10 })).ok).toBe(true);
  expect((await put({ name: lastName, protein_g: 31, fiber_g: 0, calories: 0 })).ok).toBe(true);
  const d2 = await dayOf(page);
  expect(d2.meals[0]).toMatchObject({ protein_g: 31, carbs_g: 10 });
  expect(new Date(d2.meals[0].created_at).getMinutes()).toBe(5);
  // A time five days away is refused: the time moves, never the day.
  const far = new Date(Date.now() + 5 * 864e5).toISOString();
  expect((await put({ name: lastName, protein_g: 31, fiber_g: 0, calories: 0, at: far })).status).toBe(404);
});
