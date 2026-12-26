// Next big build, item 5: QA's screen reader pass on a64ae78 (Dec 19). Each finding has its test here.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const token = (page: Page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const today = (page: Page) => page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; });
const post = async (page: Page, path: string, body: unknown) => {
  const r = await fetch(`${SERVER}/api/${path}`, { method: "POST", headers: { authorization: `Bearer ${await token(page)}`, "content-type": "application/json" }, body: JSON.stringify(body) });
  expect(r.ok, `seeded ${path} ${JSON.stringify(body)}`).toBe(true);
};
/** Heading levels on the screen, in reading order (aria-level wins over the tag, as a screen reader hears it). */
const levels = (page: Page, root: string) => page.evaluate((sel) => [...document.querySelectorAll(`${sel} h1, ${sel} h2, ${sel} h3, ${sel} [role=heading]`)]
  .filter((h) => (h as HTMLElement).offsetParent !== null).map((h) => Number(h.getAttribute("aria-level") || h.tagName[1])), root);

test("the tab bar says which tab is open", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const tabs = page.locator("#tabs button");
  await expect(page.locator("#tabs [aria-current=page]")).toHaveAttribute("data-tab", "today");
  for (const [tab, key] of [[UI.tabProgress(page), "progress"], [UI.tabMe(page), "settings"], [UI.tabToday(page), "today"]] as const) {
    await tab.click();
    await expect(page.locator("#tabs [aria-current=page]")).toHaveCount(1);
    await expect(page.locator("#tabs [aria-current=page]")).toHaveAttribute("data-tab", key);
  }
  expect(await tabs.count()).toBe(4);
});

test("Today reads as one h1 with card titles under it, and never skips a level", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const l = await levels(page, "#screen");
  expect(l.filter((x) => x === 1), `levels ${l}`).toHaveLength(1);
  expect(l[0], `levels ${l}`).toBe(1);
  for (let i = 1; i < l.length; i++) expect(l[i] - l[i - 1], `levels ${l}`).toBeLessThanOrEqual(1);
  expect(l.filter((x) => x === 2).length, `levels ${l}`).toBeGreaterThan(0);
});

test("symptom chips say whether they are on, and portion buttons have spoken names", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await post(page, "meals", { day: await today(page), quick: { name: "Greek yogurt", protein_g: 17, fiber_g: 0, calories: 120 } });
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  const chip = page.locator('#symptoms [data-s="nausea"]');
  if (!(await chip.isVisible())) await page.locator("details.more summary").click();
  await expect(chip).toHaveAttribute("aria-pressed", "false");
  await chip.click();
  await expect(page.locator('#symptoms [data-s="nausea"]')).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('#symptoms [data-s="nausea"]')).toHaveAttribute("aria-label", /nausea, mild/i);
  await UI.editMeal(page, /greek yogurt/).click();
  const s = UI.sheet(page);
  await expect(s.getByRole("radio", { name: "Half portion" })).toBeVisible();
  await expect(s.getByRole("radio", { name: "Three quarters" })).toBeVisible();
  await expect(s.getByRole("radio", { name: "One and a half" })).toBeVisible();
  await expect(s.getByRole("radio", { name: "Double" })).toBeVisible();
  await expect(s.getByRole("radio", { name: "As logged" })).toHaveAttribute("aria-checked", "true");
});

test("the doctor summary and the shot reminders have headings to jump between", async ({ app: page }) => {
  await signUpAndSetup(page, { weight: "202" }); await dismissPaywall(page);
  const day = await today(page);
  await post(page, "logs", { day, kind: "shot", label: "2.5 mg · Left belly" });
  await post(page, "logs", { day, kind: "symptom", label: "nausea", amount: 1 });
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  await UI.tabProgress(page).click();
  await page.locator("#doc").click();
  const s = UI.sheet(page);
  await expect(s.getByRole("heading", { level: 2, name: "Dose" })).toBeVisible();
  await expect(s.getByRole("heading", { level: 2, name: "Side effects" })).toBeVisible();
  await UI.closeSheet(page).click();
  await UI.tabMe(page).click();
  await page.locator("#rem").click();
  await expect(UI.sheet(page).getByRole("heading", { level: 2, name: "Around your shot" })).toBeVisible();
});
