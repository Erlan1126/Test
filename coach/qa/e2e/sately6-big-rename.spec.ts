// Big update, row 33 (rename-meal.md): a meal renamed to a different food asks which it is, shows old and new numbers,
// and nothing of the old food stays unless the person keeps it. A small fix is saved without a question.
import { test, expect, signUpAndSetup, dismissPaywall, makePro, aiRequests, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const s = UI.sheet;
// A word only this run uses, to find its own requests at the stand-in AI.
const zz = `zz${Date.now().toString(36)}${process.pid}`, yy = `yy${Date.now().toString(36)}${process.pid}`;
const who = (page: Page) => page.evaluate(() => { const x = new Date(); return { t: localStorage.getItem("CapacitorStorage.token"), day: x.toLocaleDateString("en-CA") }; });
const meals = async (page: Page) => { const { t, day } = await who(page); return (await (await fetch(`${SERVER}/api/day?day=${day}`, { headers: { authorization: `Bearer ${t}` } })).json()).meals; };
const book = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => /^CapacitorStorage\.prefs:/.test(k))!)!).book);
const CHOC = { name: "Milk chocolate", protein_g: 3, fiber_g: 1, calories: 235, carbs_g: 26, fat_g: 13, sugar_g: 23, tip: "A small square is enough." };
async function add(page: Page, quick: object, source = "text") {
  const { t, day } = await who(page);
  const r = await fetch(`${SERVER}/api/meals`, { method: "POST", headers: { authorization: `Bearer ${t}`, "content-type": "application/json" }, body: JSON.stringify({ day, quick, source }) });
  expect(r.ok).toBe(true);
}
const start = async (page: Page, pro = true) => { await signUpAndSetup(page); await dismissPaywall(page); await add(page, CHOC); if (pro) await makePro(page); else await page.reload(); };
const rename = async (page: Page, to: string, from = /milk chocolate/) => { await UI.editMeal(page, from).click(); await s(page).locator("#mn").fill(to); await s(page).getByRole("button", { name: /^save$/i }).click(); };
const setAi = async (page: Page, prefs: object) => {
  await page.waitForTimeout(1500); // the app's own first saves are done, so they can't write over this one
  await page.evaluate((p) => { const k = Object.keys(localStorage).find((x) => /^CapacitorStorage\.prefs:/.test(x))!; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)!), ...p })); }, prefs);
};
const back = (page: Page) => s(page).getByRole("button", { name: /^back$/i });

test("a small fix is saved with no question, and Undo brings the old name back", async ({ app: page }) => {
  await start(page);
  await rename(page, "milk chocolates");
  await expect(s(page)).toBeHidden();
  await expect(UI.mealsList(page)).toContainText("milk chocolates");
  await page.locator("#toast .undo").click();
  await expect(UI.mealsList(page)).toContainText("Milk chocolate");
  expect((await meals(page))[0]).toMatchObject({ name: "Milk chocolate", tip: CHOC.tip, source: "text", carbs_g: 26 });
});

test("different food, estimate again: only the name goes to the AI, and nothing of the old food stays; Undo restores all of it", async ({ app: page }) => {
  await start(page);
  const before = (await meals(page))[0];
  await rename(page, `Broccoli ${zz}`);
  await expect(s(page).getByRole("heading")).toHaveText("Is this a different food?");
  expect((await meals(page))[0].name, "nothing is saved yet").toBe("Milk chocolate");
  await s(page).locator("#rn-ai").click();
  await UI.allowAi(page).click();
  await expect(s(page).getByRole("heading", { name: "Old and new numbers" })).toBeVisible();
  await expect(s(page).locator(".rn-table")).toContainText("235"); await expect(s(page).locator(".rn-table")).toContainText("430");
  await expect(s(page)).toContainText("AI estimate. It can be off. The new name is kept either way.");
  const sent = (await aiRequests()).filter((r: object) => JSON.stringify(r).includes(`${zz}`));
  expect(sent).toHaveLength(1); expect(JSON.stringify(sent)).toContain(`<note>Broccoli ${zz}</note>`); expect(JSON.stringify(sent)).not.toMatch(/Milk chocolate/);
  await s(page).locator("#rn-new").click(); await expect(s(page)).toBeHidden();
  const after = await meals(page);
  expect(after).toHaveLength(1);
  expect(after[0]).toMatchObject({ id: before.id, name: `Broccoli ${zz}`, calories: 430, protein_g: 31, carbs_g: null, fat_g: null, sugar_g: null, source: "text", tip: "Add a side of greens for fiber.", created_at: before.created_at });
  expect(Object.keys(await book(page))).toEqual([`broccoli ${zz}`]);
  await page.locator("#toast .undo").click();
  await expect(UI.mealsList(page)).toContainText("Milk chocolate");
  expect((await meals(page))[0]).toEqual(before);
  expect(Object.keys(await book(page))).toEqual(["milk chocolate"]);
});

test("Back keeps what was typed, never closes, and the same estimate isn't asked for twice; Keep old numbers saves the name", async ({ app: page }) => {
  await start(page, false); await setAi(page, { aiOk: true, aiVer: 2 });
  const { t } = await who(page); await fetch(`${SERVER}/api/consent`, { method: "POST", headers: { authorization: `Bearer ${t}`, "content-type": "application/json" }, body: JSON.stringify({ ai: true, version: 2 }) });
  await page.reload();
  await UI.editMeal(page, /milk chocolate/).click();
  await s(page).locator('.portion [data-k="1.5"]').click(); await s(page).locator("#mn").fill(`Broccoli ${yy}`); await s(page).locator("#mt").fill("07:15");
  await s(page).getByRole("button", { name: /^save$/i }).click();
  await expect(s(page).locator("#rn-ai"), "it says a free check is used").toContainText(/uses 1 of your 3 free AI checks/i);
  await page.keyboard.press("Escape");
  await expect(s(page).locator("#mn")).toHaveValue(`Broccoli ${yy}`); await expect(s(page).locator("#mt")).toHaveValue("07:15");
  await expect(s(page).locator('.portion [data-k="1.5"]')).toHaveAttribute("aria-checked", "true");
  await s(page).getByRole("button", { name: /^save$/i }).click();
  await s(page).locator("#rn-ai").click(); await expect(s(page).locator("#rn-new")).toBeVisible();
  await back(page).click(); await expect(s(page).locator("#rn-same")).toBeVisible();
  await back(page).click(); await s(page).getByRole("button", { name: /^save$/i }).click(); await s(page).locator("#rn-ai").click();
  await expect(s(page).locator("#rn-old")).toBeVisible();
  expect((await aiRequests()).filter((r: object) => JSON.stringify(r).includes(`${yy}`))).toHaveLength(1);
  await s(page).locator("#rn-old").click(); await expect(s(page)).toBeHidden();
  const m = (await meals(page))[0];
  expect(m).toMatchObject({ name: `Broccoli ${yy}`, calories: 353, carbs_g: 39, tip: CHOC.tip });
  expect(await page.evaluate((x) => new Date(x).getHours(), m.created_at)).toBe(7);
});

test("AI off: Search foods instead, never the AI; its numbers name their source", async ({ app: page }) => {
  await start(page); await setAi(page, { aiOk: false, aiVer: 2 }); await page.reload();
  await rename(page, "fairlife core");
  await expect(s(page).locator("#rn-ai")).toHaveCount(0);
  await s(page).locator("#rn-find").click();
  await expect(s(page).locator("#fq")).toHaveValue("fairlife core");
  await s(page).locator(".food-row").first().click();
  await expect(s(page).locator("#log")).toHaveText("Compare numbers");
  await back(page).or(s(page).locator("[data-close]")).first().click(); await s(page).locator(".food-row").first().click();
  await s(page).locator("#log").click();
  await expect(s(page)).toContainText("From USDA FoodData Central, for 1 serving."); await expect(s(page)).not.toContainText(/AI estimate/);
  await s(page).locator("#rn-new").click(); await expect(s(page)).toBeHidden();
  const all = await meals(page); expect(all).toHaveLength(1);
  expect(all[0]).toMatchObject({ name: "fairlife core", protein_g: 42, source: "search", tip: "" });
});

test("saying no to the AI question goes back to the choices, with Search foods", async ({ app: page }) => {
  await start(page); await rename(page, "Broccoli"); await s(page).locator("#rn-ai").click();
  await s(page).getByRole("button", { name: /don't allow/i }).click();
  await expect(s(page).locator("#rn-find")).toBeVisible(); await expect(s(page).locator("#rn-ai")).toHaveCount(0);
  await s(page).locator("#rn-same").click(); await expect(s(page)).toBeHidden();
  expect((await meals(page))[0]).toMatchObject({ name: "Broccoli", calories: 235, tip: CHOC.tip });
});

test("no Pro and no checks: Search foods first and free, the estimate marked Pro, and Pro opens only when tapped", async ({ app: page }) => {
  await page.route("**/api/me*", async (r) => { const x = await r.fetch(); const j = await x.json(); if (j.access) j.access = { ...j.access, subscribed: false, allowed: false, freeChecksLeft: 0 }; await r.fulfill({ response: x, json: j }); });
  await start(page, false); await rename(page, "Broccoli");
  const rows = s(page).locator(".rn-pick button");
  await expect(rows).toHaveCount(3); await expect(rows.nth(0)).toContainText(/search foods.*free/i); await expect(rows.nth(1)).toContainText("Pro");
  await rows.nth(2).click(); await expect(UI.mealsList(page)).toContainText("Broccoli");
});

test("offline: the estimate says why and keeps the name; Same food is kept on the phone and sent later", async ({ app: page }) => {
  await start(page); await setAi(page, { aiOk: true, aiVer: 2 });
  const { t } = await who(page); await fetch(`${SERVER}/api/consent`, { method: "POST", headers: { authorization: `Bearer ${t}`, "content-type": "application/json" }, body: JSON.stringify({ ai: true, version: 2 }) });
  await page.reload(); await expect(UI.mealsList(page)).toContainText("Milk chocolate"); await page.waitForTimeout(1500);
  const done = s(page).getByRole("button", { name: /^done$/i }); if (await done.isVisible()) await done.click(); // "First meal logged"
  await page.route("**/api/**", (r) => r.abort("internetdisconnected"));
  await rename(page, "Broccoli"); await s(page).locator("#rn-ai").click();
  await expect(s(page).locator("#rn-err")).toContainText(/offline.*needs the internet/i);
  await s(page).locator("#rn-same").click(); await expect(s(page)).toBeHidden();
  await expect(page.locator("#toast")).toContainText(/saved on this phone/i);
  await expect(UI.mealsList(page)).toContainText("Broccoli");
  await page.unroute("**/api/**"); await page.reload();
  await expect.poll(async () => (await meals(page))[0].name).toBe("Broccoli");
  await expect(UI.mealsList(page)).toContainText("Broccoli");
});

test("a rename to a food already saved leaves that food's numbers and pin alone", async ({ app: page }) => {
  await start(page); await add(page, { name: "Broccoli", protein_g: 4, fiber_g: 5, calories: 55 }, "quick"); await page.reload();
  await UI.editMeal(page, /broccoli/).click(); await s(page).locator("#star").click(); await s(page).getByRole("button", { name: /^cancel$/i }).click();
  await rename(page, "Broccoli"); await s(page).locator("#rn-same").click(); await expect(s(page)).toBeHidden();
  expect((await meals(page)).map((m: { calories: number }) => m.calories).sort()).toEqual([235, 55]);
  expect((await book(page)).broccoli).toMatchObject({ calories: 55, protein_g: 4, fav: true });
});

test("a failed save stays on the screen and says so", async ({ app: page, problems }) => {
  await start(page); await rename(page, "Broccoli");
  await page.route("**/api/meals/*", (r) => r.fulfill({ status: 500, json: { error: "Something went wrong." } }));
  await s(page).locator("#rn-same").click();
  await expect(s(page).locator("#rn-err")).toHaveText("Something went wrong.");
  problems.serverErrors.length = 0; problems.errors.splice(0); // ours
});
