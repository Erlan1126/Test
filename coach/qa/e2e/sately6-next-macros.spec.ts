// Next update items 32 + 33: carbs, fat and sugar (optional, folded away) in Enter numbers and Edit meal,
// and the time a meal was eaten can be changed without moving it to another day.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";

const sheet = (page) => page.locator("#sheet");
const dayOf = async (page) => {
  const t = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
  const day = await page.evaluate(() => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; });
  return (await fetch(`${SERVER}/api/day?day=${day}`, { headers: { authorization: `Bearer ${t}` } })).json();
};

test("Enter numbers keeps carbs, fat and sugar folded away, saves them, and Edit meal shows and changes them", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.locator("#fab-log").click();
  await sheet(page).locator("#num").click();
  const s = sheet(page);
  await expect(s.locator("details.extras")).not.toHaveAttribute("open", "");
  await expect(s.locator("#ncarbs_g")).toBeHidden();
  await s.locator("#nn").fill("Oatmeal bowl");
  await s.locator("#np").fill("20");
  await s.locator("details.extras summary").click();
  await s.locator("#ncarbs_g").fill("45");
  await s.locator("#nfat_g").fill("6.5");
  await s.locator("#nsugar_g").fill("400");
  await s.getByRole("button", { name: /^save$/i }).click();
  await expect(s.locator("#nsugar_g:invalid, #nsugar_g[aria-invalid=true]").first()).toBeVisible();
  await s.locator("#nsugar_g").fill("12");
  await s.getByRole("button", { name: /^save$/i }).click();
  await expect(page.locator("#sheet")).toBeHidden();
  const d = await dayOf(page);
  expect(d.meals[0]).toMatchObject({ name: "Oatmeal bowl", protein_g: 20, carbs_g: 45, fat_g: 6.5, sugar_g: 12 });

  await page.locator("#meals [data-meal]").first().click();
  const e = sheet(page);
  await expect(e.locator("details.extras")).toHaveAttribute("open", "");
  await expect(e.locator("#mcarbs_g")).toHaveValue("45");
  await e.locator("#mfat_g").fill("");
  await e.getByRole("button", { name: /^save$/i }).click();
  await expect(page.locator("#sheet")).toBeHidden();
  const d2 = await dayOf(page);
  expect(d2.meals[0]).toMatchObject({ carbs_g: 45, fat_g: null, sugar_g: 12 });
});

test("a meal's time can be changed: it reorders on Today and stays on its day; older apps' edits leave extras alone", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  for (const [name, g] of [["Eggs", "18"], ["Chicken salad", "30"]]) {
    await page.locator("#fab-log").click();
    await sheet(page).locator("#num").click();
    await sheet(page).locator("#nn").fill(name);
    await sheet(page).locator("#np").fill(g);
    await sheet(page).getByRole("button", { name: /^save$/i }).click();
    await expect(page.locator("#sheet")).toBeHidden();
  }
  // Chicken salad was logged last; say it was eaten at 00:05, so it comes first.
  await page.getByRole("button", { name: "Edit Chicken salad" }).click();
  await expect(sheet(page).locator("#mt")).toHaveValue(/^\d\d:\d\d$/);
  await sheet(page).locator("#mt").fill("00:05");
  await sheet(page).getByRole("button", { name: /^save$/i }).click();
  await expect(page.locator("#sheet")).toBeHidden();
  const d = await dayOf(page);
  expect(d.meals.map((m) => m.name)).toEqual(["Chicken salad", "Eggs"]);
  const at = new Date(d.meals[0].created_at);
  expect([at.getHours(), at.getMinutes()]).toEqual([0, 5]);
  await expect(page.locator("#meals .meal").first()).toContainText("Chicken salad");

  // An edit the way 1.0 sends it (no extras, no time) changes only what it sends.
  const t = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
  const id = d.meals[0].id;
  const put = (body) => fetch(`${SERVER}/api/meals/${id}`, { method: "PUT", headers: { authorization: `Bearer ${t}`, "content-type": "application/json" }, body: JSON.stringify(body) });
  expect((await put({ name: "Chicken salad", protein_g: 30, fiber_g: 0, calories: 0, carbs_g: 10 })).ok).toBe(true);
  expect((await put({ name: "Chicken salad", protein_g: 31, fiber_g: 0, calories: 0 })).ok).toBe(true);
  const d2 = await dayOf(page);
  expect(d2.meals[0]).toMatchObject({ protein_g: 31, carbs_g: 10 });
  expect(new Date(d2.meals[0].created_at).getMinutes()).toBe(5);
  // A time five days away is refused: the time moves, never the day.
  const far = new Date(Date.now() + 5 * 864e5).toISOString();
  expect((await put({ name: "Chicken salad", protein_g: 31, fiber_g: 0, calories: 0, at: far })).status).toBe(404);
});
