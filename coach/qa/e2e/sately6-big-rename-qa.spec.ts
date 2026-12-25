// Row 33: renaming a meal to a different food asks if it should be estimated again; a small fix never asks.
// Rules: /mnt/project-files/sately/next-update/big-update/rename-meal.md. QA, Dec 24 2026.
// The words below are the ones in the rules. If Design changes a label, change it in W, once.
import { test, expect, signUpAndSetup, dismissPaywall, makePro, SERVER } from "./fixtures";
import { UI, settled } from "./ui";
import type { Page } from "@playwright/test";

const W = { ask: /is this a different food\?/i, same: /same food, new name/i, again: /different food, estimate again/i, use: /use new numbers/i, keep: /keep old numbers/i, search: /search foods/i };
const CHOC = { name: "Chocolate", protein_g: 4, fiber_g: 3, calories: 230, carbs_g: 25, fat_g: 13, sugar_g: 21, tip: "Chocolate tip: a small square is plenty." };
type Row = typeof CHOC & { id: string; day: string; created_at: string };

const head = async (p: Page) => ({ authorization: `Bearer ${await p.evaluate(() => localStorage.getItem("CapacitorStorage.token"))}`, "content-type": "application/json" });
const today = (p: Page) => p.evaluate(() => new Date().toLocaleDateString("en-CA"));
const add = async (p: Page, m: Partial<typeof CHOC>) => {
  const r = await fetch(`${SERVER}/api/meals`, { method: "POST", headers: await head(p), body: JSON.stringify({ day: await today(p), quick: m, source: "text" }) });
  expect(r.ok, await r.clone().text()).toBe(true); return (await r.json()).id as string;
};
const meals = async (p: Page): Promise<Row[]> => (await (await fetch(`${SERVER}/api/day?day=${await today(p)}`, { headers: await head(p) })).json()).meals;
const prefs = (p: Page) => p.evaluate(() => JSON.parse(localStorage.getItem(`CapacitorStorage.prefs:${localStorage.getItem("CapacitorStorage.uid")}`) || "{}"));
const setPrefs = (p: Page, patch: object) => p.evaluate((x) => { const k = `CapacitorStorage.prefs:${localStorage.getItem("CapacitorStorage.uid")}`; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) || "{}"), ...x })); }, patch);
const num = (m: any) => [m.protein_g, m.fiber_g, m.calories, m.carbs_g, m.fat_g, m.sugar_g].map((v) => (v == null ? null : Number(v)));
const OLD = num(CHOC);
const consent = async (p: Page, ai: boolean) => expect((await fetch(`${SERVER}/api/consent`, { method: "POST", headers: await head(p), body: JSON.stringify({ ai, ...(ai ? { version: (await import("../../server/lib/consent.ts").catch(() => ({} as any))).AI_VERSION } : {}) }) })).ok).toBe(true);
/** Every estimate THIS phone asked for. The stand-in AI is shared by tests running side by side, so its own list can't tell. */
const sentBy = new WeakMap<Page, string[]>();
const asked = async (p: Page) => sentBy.get(p) ?? [];
const home = async (p: Page) => { await p.reload(); await expect(UI.tabToday(p)).toBeVisible(); await expect(p.locator("#meals [data-meal]").first()).toBeVisible(); };

/** Someone with one chocolate in the diary (and in their usuals), who has said yes to AI unless `ai` is false. */
async function start(p: Page, o: { pro?: boolean; ai?: boolean; more?: Partial<typeof CHOC>[]; first?: Partial<typeof CHOC> } = {}) {
  const sent: string[] = []; sentBy.set(p, sent);
  p.on("request", (r) => { if (r.method() === "POST" && /\/api\/meals$/.test(r.url()) && /"preview":true/.test(r.postData() || "")) sent.push(r.postData()!); });
  await signUpAndSetup(p); await dismissPaywall(p);
  for (const m of o.more || []) await add(p, m);
  const id = await add(p, o.first ?? CHOC);
  if (o.pro !== false) await makePro(p);
  if (o.ai !== false) {
    // The person's own yes, through the app's own question, so the version is always the current one.
    await UI.tabToday(p).click(); await UI.typeMeal(p).click(); await settled(p);
    if (await UI.allowAi(p).isVisible().catch(() => false)) await UI.allowAi(p).click();
    await expect(UI.mealText(p)).toBeVisible(); await UI.closeSheet(p).click(); await expect(UI.sheet(p)).toBeHidden();
  }
  await home(p);
  return id;
}
const open = async (p: Page, from: string) => { await UI.editMeal(p, new RegExp(from, "i")).first().click(); await settled(p); };
const rename = async (p: Page, from: string, to: string) => { await open(p, from); await p.getByLabel(/^name$/i).fill(to); await UI.sheet(p).getByRole("button", { name: /^save$/i }).click(); };
const pick = async (p: Page, name: RegExp) => { await expect(p.getByText(W.ask)).toBeVisible(); await settled(p); await UI.sheet(p).getByRole("button", { name }).click(); };
const only = async (p: Page) => { const all = await meals(p); expect(all, "one meal, never two").toHaveLength(1); return all[0]; };

for (const [from, to] of [["Brocoli", "Broccoli"], ["Egg", "Eggs"], ["Turkey wrap", "turkey wrap"], ["Turkey wrap", "Turkey wrap with cheese"], ["Jalapeno soup", "Jalapeño soup"], ["Greek yougurt", "Greek yogurt"]])
  test(`rename: "${from}" to "${to}" is a small fix and saves at once`, async ({ app: page }) => {
    const id = await start(page, { first: { ...CHOC, name: from } });
    await rename(page, from, to);
    await expect(UI.sheet(page)).toBeHidden(); await expect(page.getByText(W.ask)).toHaveCount(0);
    const m = await only(page); expect([m.id, m.name, ...num(m)]).toEqual([id, to, ...OLD]); expect(await asked(page)).toEqual([]);
  });

// Close in spelling, far apart as food: when unsure, ask.
for (const [from, to] of [["Chocolate", "Broccoli"], ["Rice and chicken", "Rice and beans"], ["Ham", "Yam"], ["Beer", "Beet"], ["Chicken", "Chickpeas"], ["Pollo", "Brócoli"]])
  test(`rename: "${from}" to "${to}" asks first, with no AI call and nothing saved yet`, async ({ app: page }) => {
    await start(page, { first: { ...CHOC, name: from } });
    await rename(page, from, to);
    await expect(page.getByText(W.ask)).toBeVisible();
    await expect(UI.sheet(page).getByRole("button", { name: W.same })).toBeVisible(); await expect(UI.sheet(page).getByRole("button", { name: W.again })).toBeVisible();
    await expect(UI.sheet(page), "nobody is told they did something wrong").not.toContainText(/wrong|mistake|error|invalid|can't rename/i);
    expect((await only(page)).name).toBe(from); expect(await asked(page)).toEqual([]);
  });

test("rename: Same food, new name changes only the name", async ({ app: page }) => {
  const id = await start(page), was = await only(page);
  await rename(page, "Chocolate", "Bedtime treat"); await pick(page, W.same);
  await expect(UI.sheet(page)).toBeHidden(); const m = await only(page);
  expect([m.id, m.name, ...num(m)]).toEqual([id, "Bedtime treat", ...OLD]); expect(m.created_at).toBe(was.created_at); expect(await asked(page)).toEqual([]);
});

test("rename: a different food shows old and new numbers, then replaces every number and keeps the meal in its place", async ({ app: page }) => {
  const id = await start(page), was = await only(page);
  await rename(page, "Chocolate", "Broccoli"); await pick(page, W.again);
  await expect(UI.sheet(page).getByRole("button", { name: W.use })).toBeVisible({ timeout: 15000 });
  await expect(UI.sheet(page), "old numbers").toContainText("230"); await expect(UI.sheet(page), "new numbers").toContainText("430");
  expect((await only(page)).name, "nothing is saved before the choice").toBe("Chocolate");
  await UI.sheet(page).getByRole("button", { name: W.use }).click(); await expect(UI.sheet(page)).toBeHidden();
  const m = await only(page); expect([m.id, m.name, m.created_at]).toEqual([id, "Broccoli", was.created_at]);
  expect(num(m).slice(0, 3)).toEqual([31, 6, 430]);
  for (const [k, v] of [["carbs_g", 25], ["fat_g", 13], ["sugar_g", 21]] as const) expect(m[k] == null ? null : Number(m[k]), `${k} of the old food is gone`).not.toBe(v);
  expect(m.tip || "", "the old food's tip is gone").not.toMatch(/chocolate/i);
  const sent = await asked(page); expect(sent, "one estimate").toHaveLength(1); expect(sent[0]).toMatch(/broccoli/i); const { client_id: _, day: __, ...body } = JSON.parse(sent[0]); expect(body, "only the new name is sent").toEqual({ text: "Broccoli", preview: true });
  const book = (await prefs(page)).book; expect(book.broccoli).toMatchObject({ protein_g: 31, calories: 430 }); expect(book.chocolate?.off || !book.chocolate, "the old name leaves the usuals").toBeTruthy();
});

test("rename: Keep the old ones saves the new name with the old numbers", async ({ app: page }) => {
  await start(page); await rename(page, "Chocolate", "Broccoli"); await pick(page, W.again);
  await UI.sheet(page).getByRole("button", { name: W.keep }).click({ timeout: 15000 }); await expect(UI.sheet(page)).toBeHidden();
  const m = await only(page); expect([m.name, ...num(m)]).toEqual(["Broccoli", ...OLD]);
});

test("rename: a second rename gets its own estimate, not the first one's again", async ({ app: page }) => {
  await start(page);
  await rename(page, "Chocolate", "Broccoli"); await pick(page, W.again); await UI.sheet(page).getByRole("button", { name: W.use }).click({ timeout: 15000 }); await expect(UI.sheet(page)).toBeHidden();
  await rename(page, "Broccoli", "Pizza"); await pick(page, W.again); await UI.sheet(page).getByRole("button", { name: W.use }).click({ timeout: 15000 }); await expect(UI.sheet(page)).toBeHidden();
  const m = await only(page); expect([m.name, ...num(m).slice(0, 3)]).toEqual(["Pizza", 22, 2, 820]); expect(await asked(page)).toHaveLength(2);
});

test("rename: two fast taps on estimate again make one estimate", async ({ app: page }) => {
  await start(page); await page.route(/\/api\/meals$/, async (r) => { await new Promise((ok) => setTimeout(ok, 600)); await r.continue(); });
  await rename(page, "Chocolate", "Broccoli"); await expect(page.getByText(W.ask)).toBeVisible(); await settled(page);
  const b = (await UI.sheet(page).getByRole("button", { name: W.again }).boundingBox())!;
  await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2, { clickCount: 2, delay: 20 }); // a real double tap on the same spot
  await expect(UI.sheet(page).getByRole("button", { name: W.use })).toBeVisible({ timeout: 15000 }); expect(await asked(page)).toHaveLength(1);
});

test("rename: closing the question goes back to Edit meal with the name, time and portion still there", async ({ app: page }) => {
  await start(page); await open(page, "Chocolate");
  await page.getByLabel(/^name$/i).fill("Broccoli"); await page.getByLabel(/time you ate it/i).fill("07:15");
  const portion = UI.sheet(page).getByRole("radio").last(); await portion.click(); const k = await portion.getAttribute("data-k");
  await UI.sheet(page).getByRole("button", { name: /^save$/i }).click(); await expect(page.getByText(W.ask)).toBeVisible(); await settled(page);
  await UI.sheet(page).getByRole("button", { name: /^(close|cancel|back|not now)$/i }).last().click();
  await expect(page.getByLabel(/^name$/i)).toHaveValue("Broccoli"); await expect(page.getByLabel(/time you ate it/i)).toHaveValue("07:15");
  await expect(UI.sheet(page).locator(`[role=radio][data-k="${k}"]`)).toHaveAttribute("aria-checked", "true");
  const m = await only(page); expect([m.name, ...num(m)]).toEqual(["Chocolate", ...OLD]);
});

test("rename: AI off offers Search foods, never turns AI on and never blocks the name", async ({ app: page }) => {
  await start(page, { ai: false }); await consent(page, false); await setPrefs(page, { aiOk: false, aiVer: 2 }); await home(page);
  await rename(page, "Chocolate", "Broccoli"); await expect(page.getByText(W.ask)).toBeVisible();
  await expect(UI.sheet(page).getByRole("button", { name: W.search })).toBeVisible(); await expect(UI.sheet(page).getByRole("button", { name: W.again })).toHaveCount(0);
  await pick(page, W.same); await expect(UI.sheet(page)).toBeHidden(); expect((await only(page)).name).toBe("Broccoli");
  const me = await (await fetch(`${SERVER}/api/me`, { headers: await head(page) })).json(); expect(me.aiOk).toBe(false); expect(await asked(page)).toEqual([]);
});

test("rename: Search foods from the question changes this meal, it doesn't log a second one", async ({ app: page }) => {
  const id = await start(page, { ai: false }); await consent(page, false); await setPrefs(page, { aiOk: false, aiVer: 2 }); await home(page);
  await rename(page, "Chocolate", "Core power"); await pick(page, W.search);
  const box = UI.sheet(page).getByRole("searchbox").or(UI.sheet(page).getByRole("textbox")).first(); await expect(box, "the new name is already typed").toHaveValue(/core power/i);
  await box.press("Enter"); await UI.sheet(page).getByRole("button", { name: /core power elite/i }).first().click({ timeout: 10000 });
  await UI.sheet(page).getByRole("button", { name: /^compare numbers$/i }).click();
  await expect(UI.sheet(page), "the source is named, never AI").not.toContainText(/AI estimate/i); await UI.sheet(page).getByRole("button", { name: W.use }).click();
  await expect.poll(async () => (await meals(page)).map((m) => `${m.id === id} ${/core power/i.test(m.name)} ${Number(m.protein_g)}`)).toEqual(["true true 42"]);
});

test.describe("a new free account with no checks", () => {
  test.use({ qa: { newAccount: true, firstPro: true } });
  test("rename: gets Search foods first and a Pro label, and no Pro page unless it is tapped", async ({ app: page }) => {
    await start(page, { pro: false, ai: false }); await rename(page, "Chocolate", "Broccoli"); await expect(page.getByText(W.ask)).toBeVisible();
    const find = UI.sheet(page).getByRole("button", { name: W.search }), est = UI.sheet(page).getByRole("button", { name: /AI estimate/i });
    await expect(find).toBeVisible(); await expect(est).toContainText(/pro/i); await expect(page.locator("#sheet .nu-week")).toHaveCount(0);
    expect((await find.boundingBox())!.y, "Search foods comes first").toBeLessThan((await est.boundingBox())!.y);
    await pick(page, W.same); await expect(UI.sheet(page)).toBeHidden(); expect((await only(page)).name).toBe("Broccoli"); expect(await asked(page)).toEqual([]);
  });
});

test("rename: a free account with checks is told one is used, and exactly one is", async ({ app: page }) => {
  await start(page, { pro: false }); const left = async () => (await (await fetch(`${SERVER}/api/me`, { headers: await head(page) })).json()).access.freeChecksLeft; const was = await left(); expect(was).toBeGreaterThan(0);
  await rename(page, "Chocolate", "Broccoli"); await expect(page.getByText(W.ask)).toBeVisible();
  await expect(UI.sheet(page).getByRole("button", { name: /estimate again/i })).toContainText(/check/i); expect(await left(), "asking costs nothing").toBe(was);
  await pick(page, /estimate again/i); await UI.sheet(page).getByRole("button", { name: W.use }).click({ timeout: 15000 }); await expect(UI.sheet(page)).toBeHidden(); expect(await left()).toBe(was - 1);
});

test("rename: a name that isn't food keeps what was typed, the old numbers and the free check", async ({ app: page }) => {
  await start(page, { pro: false }); const left = async () => (await (await fetch(`${SERVER}/api/me`, { headers: await head(page) })).json()).access.freeChecksLeft; const was = await left();
  await rename(page, "Chocolate", "Keyboard"); await pick(page, /estimate again/i);
  await expect(UI.sheet(page)).toContainText(/doesn't look like food|couldn't|try/i, { timeout: 15000 }); await expect(UI.sheet(page).getByRole("button", { name: W.use })).toHaveCount(0);
  const m = await only(page); expect([m.name, ...num(m)]).toEqual(["Chocolate", ...OLD]); expect(await left()).toBe(was);
});

test("rename: offline, the new name is kept and arrives once; the estimate says it needs the internet", async ({ app: page }) => {
  const id = await start(page); await page.context().setOffline(true);
  await rename(page, "Chocolate", "Broccoli"); await pick(page, W.again);
  await expect(UI.sheet(page)).toContainText(/internet|connection|offline|online/i); expect(await UI.sheet(page).innerHTML(), "what was typed is still there").toMatch(/broccoli/i);
  const same = UI.sheet(page).getByRole("button", { name: W.same });
  if (!(await same.isVisible())) await UI.sheet(page).getByRole("button", { name: /^save$/i }).click();
  await same.click(); await expect(UI.sheet(page)).toBeHidden(); await expect(page.locator("#meals")).toContainText("Broccoli");
  const tried = (await asked(page)).length; await page.context().setOffline(false); await page.evaluate(() => window.dispatchEvent(new Event("online")));
  await expect.poll(async () => (await meals(page)).map((m) => [m.id, m.name, ...num(m)]), { timeout: 15000 }).toEqual([[id, "Broccoli", ...OLD]]); expect((await asked(page)).length, "the estimate tried offline is not sent again later").toBe(tried);
});

for (const how of ["same", "again"] as const) test(`rename: Undo after "${how === "same" ? "same food" : "new numbers"}" brings back the old name, every number and the usual`, async ({ app: page }) => {
  const id = await start(page), was = await only(page), book = (await prefs(page)).book.chocolate;
  await rename(page, "Chocolate", "Broccoli"); await pick(page, W[how]);
  if (how === "again") await UI.sheet(page).getByRole("button", { name: W.use }).click({ timeout: 15000 });
  await expect(UI.sheet(page)).toBeHidden(); await UI.toast(page).getByRole("button", { name: /undo/i }).click();
  await expect.poll(async () => (await meals(page)).map((m) => [m.id, m.name, ...num(m), m.created_at])).toEqual([[id, "Chocolate", ...OLD, was.created_at]]);
  await expect.poll(async () => { const b = (await prefs(page)).book; return [b.chocolate?.calories, !!b.chocolate?.off, !b.broccoli || !!b.broccoli.off]; }).toEqual([book.calories, false, true]);
});

for (const how of ["same", "again"] as const) test(`rename: a saved food with that name keeps its own numbers and pin (${how})`, async ({ app: page }) => {
  await start(page, { more: [{ name: "Broccoli", protein_g: 3, fiber_g: 2, calories: 31 }] });
  const b = (await prefs(page)).book; await setPrefs(page, { book: { ...b, broccoli: { ...b.broccoli, fav: true } } }); await home(page);
  await rename(page, "Chocolate", "Broccoli"); await pick(page, W[how]);
  if (how === "again") await UI.sheet(page).getByRole("button", { name: W.use }).click({ timeout: 15000 });
  await expect(UI.sheet(page)).toBeHidden(); await page.waitForTimeout(500);
  expect((await prefs(page)).book.broccoli).toMatchObject({ protein_g: 3, fiber_g: 2, calories: 31, fav: true });
  expect((await meals(page)).map((m) => Number(m.calories)).sort((x, y) => x - y)).toEqual([31, how === "same" ? 230 : 430]);
});

test("rename: the product saved for a barcode stays as it was", async ({ app: page }) => {
  await start(page); const labels = { "3017620422003": { at: 1, prod: { product_name: "Chocolate", serving_size: "40 g", nutriments: { "energy-kcal_serving": 230, proteins_serving: 4 } } } };
  await setPrefs(page, { labels }); await home(page);
  await rename(page, "Chocolate", "Broccoli"); await pick(page, W.again); await UI.sheet(page).getByRole("button", { name: W.use }).click({ timeout: 15000 }); await expect(UI.sheet(page)).toBeHidden();
  expect((await prefs(page)).labels).toEqual(labels);
});
