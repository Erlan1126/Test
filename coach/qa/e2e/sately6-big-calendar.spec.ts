// Next big update, rows 1 and 2: the calendar button and past days that look like Today. Red until built (QA, Dec 24).
// Uses the names from the approved sketch: #cal, #daypop, .dp-card, #dp-t (Week/Month), [data-d], #gotoday.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import { a11yIssues } from "./audit";
import type { Page } from "@playwright/test";
const token = (page: Page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const dayAt = (page: Page, n: number) => page.evaluate((k) => { const d = new Date(); d.setDate(d.getDate() + k); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }, n);
const meal = async (page: Page, day: string, g: number) => { const r = await fetch(`${SERVER}/api/meals`, { method: "POST", headers: { authorization: `Bearer ${await token(page)}`, "content-type": "application/json" }, body: JSON.stringify({ day, quick: { name: "Chicken bowl", protein_g: g, fiber_g: 4, calories: 400 } }) }); expect(r.ok).toBe(true); };
async function start(page: Page) {
  await signUpAndSetup(page); await dismissPaywall(page);
  await meal(page, await dayAt(page, -1), 180); await meal(page, await dayAt(page, -2), 40); await meal(page, await dayAt(page, -120), 180);
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
}
/** Today slides its cards in for a moment: measure once nothing moves. */
const still = async (page: Page) => { let a = -1; await expect.poll(async () => { const b = (await page.locator(".hero-ring").boundingBox())!.y, same = b === a; a = b; return same; }, { intervals: [350] }).toBe(true); };
const card = (page: Page) => page.locator("#daypop .dp-card");
/** The app picks its large-text layout on a resize (same as sweep-ax.spec.ts). */
const bigText = async (page: Page, px: number) => { await page.addStyleTag({ content: `html{font-size:${px}px!important}` }); await page.evaluate(() => dispatchEvent(new Event("resize"))); await expect(page.locator("html")).toHaveAttribute("data-big-type", ""); };

test("one calendar button takes the place of the two arrows, and opening it moves nothing", async ({ app: page }) => {
  await start(page);
  await expect(page.locator("#prev, #next")).toHaveCount(0);
  const cal = page.getByRole("button", { name: "Choose a day" }), ring = page.locator(".hero-ring");
  await still(page); const y = (await ring.boundingBox())!.y; await cal.click(); await expect(card(page)).toBeVisible(); await still(page);
  expect((await ring.boundingBox())!.y).toBe(y);
  await page.locator(`#daypop [data-d="${await dayAt(page, 0)}"]`).click(); await expect(page.locator("#daypop")).toHaveCount(0);
});

test("a screen reader and a keyboard can use it: names, focus in and back, Escape, no way out behind it", async ({ app: page }) => {
  await start(page);
  const cal = page.locator("#cal"); await cal.focus(); await page.keyboard.press("Enter");
  await expect(cal).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("dialog", { name: "Choose a day" })).toBeVisible();
  await expect(card(page).locator(":focus")).toHaveAttribute("aria-current", "date");
  await card(page).locator("#dp-t").click();
  await expect.poll(() => page.evaluate(() => !!document.activeElement?.closest("#daypop")), { message: "focus stays inside after Month" }).toBe(true);
  for (let i = 0; i < 60; i++) { await page.keyboard.press("Tab"); expect(await page.evaluate(() => !!document.activeElement?.closest("#daypop")), `Tab ${i + 1} stays inside`).toBe(true); }
  await expect(page.locator(`#daypop [data-d="${await dayAt(page, -1)}"]`).or(card(page)).first()).toBeVisible();
  const labels = await card(page).locator("[data-d]").evaluateAll((l) => l.map((e) => e.getAttribute("aria-label") || ""));
  for (const l of labels) expect(l, "every day says its date").toMatch(/\d/);
  expect((await a11yIssues(page)).map((i) => `${i.rule}: ${i.detail}`)).toEqual([]);
  await page.keyboard.press("Escape"); await expect(page.locator("#daypop")).toHaveCount(0); await expect(cal).toBeFocused();
});

test("days say in words if the goal was reached, and a coming day can't be picked", async ({ app: page }) => {
  await start(page); await page.locator("#cal").click(); await page.locator("#dp-t").click();
  const one = async (n: number) => { const d = await dayAt(page, n); for (let i = 0; i < 6 && !(await page.locator(`#daypop [data-d="${d}"]`).count()); i++) await page.getByRole("button", { name: "Previous month" }).click(); return page.locator(`#daypop [data-d="${d}"]`); };
  await expect(await one(-1)).toHaveAttribute("aria-label", /goal reached/i);
  await expect(await one(-2)).toHaveAttribute("aria-label", /40 g/);
  await expect(await one(-120), "a month from long ago is loaded, not shown as empty").toHaveAttribute("aria-label", /goal reached/i);
  await page.keyboard.press("Escape"); await page.locator("#cal").click();
  const t = await dayAt(page, 0); for (const b of await page.locator("#daypop [data-d]").all()) if ((await b.getAttribute("data-d"))! > t) await expect(b).toBeDisabled();
});

test("a past day has the sky of Today, a meal goes to that day, and Today brings the person back", async ({ app: page }) => {
  await start(page); const d = await dayAt(page, -1);
  await page.locator("#cal").click(); if (!(await page.locator(`#daypop [data-d="${d}"]`).isVisible())) await page.locator("#dp-t").click();
  await page.locator(`#daypop [data-d="${d}"]`).click();
  await expect(page.locator('.sky[data-tod="past"]')).toHaveCount(0); await expect(page.locator(".sky .scape").first()).toBeAttached();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/yesterday/i);
  await UI.easyLog(page, /protein shake/i).click(); await expect(page.locator("#meals")).toContainText(/protein shake/i);
  await page.locator("#gotoday").click(); await expect(page.locator("#gotoday")).toHaveCount(0);
  await expect(page.locator("#meals")).not.toContainText(/protein shake/i);
});

for (const [name, size, px] of [["small iPhone", { width: 375, height: 667 }, 17], ["Samsung", { width: 360, height: 780 }, 17], ["small iPhone, largest text", { width: 375, height: 667 }, 53], ["iPad window", { width: 820, height: 1180 }, 17]] as const)
  test(`week and month fit and can be tapped: ${name}`, async ({ app: page }) => {
    await page.setViewportSize(size); await start(page); if (px !== 17) await bigText(page, px);
    await page.locator("#cal").click(); await page.waitForTimeout(500);
    for (const view of ["week", "month"]) {
      if (process.env.QA_SHOT_DIR) await page.screenshot({ path: `${process.env.QA_SHOT_DIR}/${name.replace(/\W+/g, "-")}-${view}.png` });
      const c = (await card(page).boundingBox())!;
      expect.soft(c.x, `${view}: left edge`).toBeGreaterThanOrEqual(0); expect.soft(c.x + c.width, `${view}: right edge`).toBeLessThanOrEqual(size.width);
      const last = card(page).locator("[data-d]").last(); await last.scrollIntoViewIfNeeded();
      const b = (await last.boundingBox())!; expect.soft(b.y + b.height, `${view}: the last day can be reached`).toBeLessThanOrEqual(size.height);
      expect.soft(b.height, `${view}: tall enough to tap`).toBeGreaterThanOrEqual(44); expect.soft(b.width, `${view}: wide enough to tap`).toBeGreaterThanOrEqual(40);
      const cut = await card(page).locator("button, b").evaluateAll((l) => l.filter((e) => (e as HTMLElement).offsetWidth && e.scrollWidth > (e as HTMLElement).clientWidth + 1 && getComputedStyle(e).display !== "inline").map((e) => e.textContent));
      expect.soft(cut, `${view}: no cut words`).toEqual([]);
      if (view === "week") await page.locator("#dp-t").click();
    }
  });
