// Last small fixes before 1.1.0, from the Android phone and iPhone tests of Dec 21.
import { test, expect, signUpAndSetup, dismissPaywall, makePro } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const usualCard = (p: Page) => p.locator(".card.usual").filter({ has: p.locator("[data-usual]") });
const openCoach = async (p: Page) => { await p.locator('[data-tab="coach"]').first().click(); await expect(p.locator("#cmsg")).toBeVisible(); };
const logMilk = async (p: Page) => {
  await UI.addMeal(p).click(); await UI.sheet(p).getByRole("button", { name: /search foods/i }).click();
  await UI.sheet(p).locator("#fq").fill("fairlife milk"); await UI.sheet(p).locator(".food-row").first().click();
  await UI.sheet(p).locator("#log").click();
  await expect(p.locator("#toast")).toContainText(/protein/i);
};

test("a deleted meal leaves Your usuals, now and after a relaunch", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await logMilk(page);
  await expect(usualCard(page)).toContainText(/fairlife/i);
  await page.locator("[data-meal]").first().click();
  const del = UI.sheet(page).locator("#del"); await del.click(); await del.click();
  await expect(page.locator("#toast")).toContainText("Meal deleted");
  await expect(usualCard(page)).toHaveCount(0);
  await page.reload();
  await expect(page.locator("#fab-log.in")).toBeVisible();
  await expect(usualCard(page)).toHaveCount(0);
});

test("Undo right after logging takes the meal out of Your usuals too", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await logMilk(page);
  await page.locator("#toast .undo").click();
  await expect(page.locator("#toast")).toContainText("Removed");
  await expect(usualCard(page)).toHaveCount(0);
});

test("a usual can be removed by hand while its meal stays in the diary, and Undo brings it back", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await logMilk(page);
  await usualCard(page).locator("[data-usual]").first().click();
  await expect(UI.sheet(page).getByRole("button", { name: "Remove from usuals" })).toBeVisible();
  if (process.env.SHOT) { await page.waitForTimeout(500); await page.screenshot({ path: `${process.env.SHOT}/usual.png` }); }
  await UI.sheet(page).getByRole("button", { name: "Remove from usuals" }).click();
  await expect(usualCard(page)).toHaveCount(0);
  await expect(page.locator("[data-meal]")).toHaveCount(1);
  await page.locator("#toast .undo").click();
  await expect(usualCard(page)).toContainText(/fairlife/i);
});

test("the camera button returns when the keyboard closes and the box keeps its focus (Android's back button)", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await openCoach(page);
  await page.locator("#cmsg").focus();
  await page.evaluate(() => (window as any).__qa.keyboardShow(300));
  await expect(page.locator("#fab-log")).toBeHidden();
  await page.evaluate(() => (window as any).__qa.keyboardHide());
  expect(await page.evaluate(() => document.activeElement?.id)).toBe("cmsg");
  await expect(page.locator("#fab-log.in")).toBeVisible();
});

test("Search foods: the hint fits its box, and the amount sheet opens at its top", async ({ app: page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.addMeal(page).click(); await UI.sheet(page).getByRole("button", { name: /search foods/i }).click();
  const fits = await page.locator("#fq").evaluate((el: HTMLInputElement) => {
    const s = getComputedStyle(el), c = document.createElement("canvas").getContext("2d")!; c.font = s.font;
    return c.measureText(el.placeholder).width <= el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight);
  });
  expect(fits).toBe(true);
  await page.locator("#fq").fill("fairlife milk"); await expect(page.locator(".food-row")).toHaveCount(1);
  // A long list, scrolled down to the tapped result.
  await page.evaluate(() => { const p = document.querySelector("#sheet .panel") as HTMLElement; const pad = document.createElement("div"); pad.style.height = "1200px"; p.querySelector("#fres")!.prepend(pad); p.scrollTop = 900; });
  await page.locator(".food-row").first().click();
  await expect(UI.sheet(page).locator("#log")).toBeVisible();
  expect(await page.locator("#sheet .panel").evaluate((p) => p.scrollTop)).toBe(0);
});

test("the page behind a sheet stays still, and a tall sheet still scrolls", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.addMeal(page).click(); await expect(UI.sheet(page).locator(".panel")).toBeVisible();
  const blocked = (sel: string) => page.evaluate((s) => {
    const el = document.querySelector(s)!, t = new Touch({ identifier: 1, target: el, clientX: 50, clientY: 50 });
    return !el.dispatchEvent(new TouchEvent("touchmove", { bubbles: true, cancelable: true, touches: [t], changedTouches: [t] }));
  }, sel);
  expect(await blocked("#sheet"), "the dimmed part").toBe(true);
  expect(await blocked("#sheet h1"), "a sheet with nothing to scroll").toBe(true);
  await page.evaluate(() => { const d = document.createElement("div"); d.style.height = "2000px"; document.querySelector("#sheet .panel")!.append(d); });
  expect(await blocked("#sheet h1"), "a tall sheet").toBe(false);
});

for (const width of [375, 393]) test(`Coach at ${width}: Logged, Edit and Undo share one line`, async ({ app: page }) => {
  await page.setViewportSize({ width, height: 812 });
  await signUpAndSetup(page); await dismissPaywall(page); await makePro(page);
  await openCoach(page);
  await page.locator("#cmsg").fill("I had a turkey sandwich"); await page.locator("#csend").click();
  await UI.allowAi(page).click();
  const row = page.locator(".logged").last(); await expect(row.getByRole("button", { name: "Undo" })).toBeVisible({ timeout: 15_000 });
  const mid = await row.locator(":scope > *").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return Math.round(r.top + r.height / 2); }));
  expect(Math.max(...mid) - Math.min(...mid), JSON.stringify(mid)).toBeLessThanOrEqual(3);
  if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/coach-${width}.png` });
  // Undone in Coach: it isn't left behind in the usuals on Today.
  await row.getByRole("button", { name: "Undo" }).click(); await expect(row).toContainText("Removed");
  await page.locator('[data-tab="today"]').click(); await expect(page.locator("#screen .card.easy").first()).toBeVisible();
  await expect(usualCard(page)).toHaveCount(0);
});

test.describe("without Pro on the smallest iPhone", () => {
  test.use({ qa: { newAccount: true } });
  test("Coach: the last suggestion keeps a gap above the message box", async ({ app: page }) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await signUpAndSetup(page); await dismissPaywall(page);
    await page.addStyleTag({ content: ":root{--safe-top:20px!important}" }); // the SE's status bar: without it the page starts 20 px higher than on the phone
    await openCoach(page); await page.waitForTimeout(600);
    const gap = await page.evaluate(() => document.querySelector(".composer")!.getBoundingClientRect().top - [...document.querySelectorAll(".suggest button")].pop()!.getBoundingClientRect().bottom);
    expect(gap).toBeGreaterThanOrEqual(8);
    if (process.env.SHOT) await page.screenshot({ path: `${process.env.SHOT}/coach-se.png` });
  });
});

// Real-phone passes of Dec 22, for the build after 1.1.0.
test("Coach is told a meal was undone, with its numbers, on the next message", async ({ app: page }) => {
  const sent: any[] = [];
  await page.route("**/api/coach", async (r) => { if (r.request().method() === "POST") sent.push(r.request().postDataJSON()); await r.continue(); });
  await signUpAndSetup(page); await dismissPaywall(page); await makePro(page);
  await openCoach(page);
  await page.locator("#cmsg").fill("I had a turkey sandwich"); await page.locator("#csend").click();
  await UI.allowAi(page).click();
  const row = page.locator(".logged").last(); await row.getByRole("button", { name: "Undo" }).click({ timeout: 15_000 });
  await expect(row).toContainText("Removed");
  await page.locator("#cmsg").fill("Did you save my sandwich?"); await page.locator("#csend").click();
  await expect.poll(() => sent.length, { timeout: 15_000 }).toBe(2);
  const turn = sent[1].history.find((t: any) => t.role === "coach");
  expect(turn.meal).toMatchObject({ undone: true });
  expect(turn.meal.protein_g).toBeGreaterThan(0);
  await expect(page.locator(".bubble.ai:not(.typing):not(.note)")).toHaveCount(2, { timeout: 15_000 }); // the server takes it and answers
});

test("Edit meal: a drag that starts on another field puts the keyboard away, one inside the same field does not", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await logMilk(page);
  await page.locator("[data-meal]").first().click();
  const drag = (sel: string) => page.evaluate((s) => {
    const el = document.querySelector(s)!, r = el.getBoundingClientRect();
    const fire = (type: string, dy: number) => { const e = new Event(type, { bubbles: true }); Object.defineProperty(e, "touches", { value: [{ clientX: r.left + 40, clientY: r.top + 10 + dy }] }); el.dispatchEvent(e); };
    fire("touchstart", 0); fire("touchmove", 70);
  }, sel);
  const at = () => page.evaluate(() => document.activeElement?.id);
  await page.locator("#mn").focus();
  await page.evaluate(() => (window as any).__qa.keyboardShow(300));
  await drag("#mn"); expect(await at()).toBe("mn");
  await drag("#mt"); expect(await at()).not.toBe("mn");
  await expect(page.locator("html")).not.toHaveAttribute("data-kb", "");
  await expect(UI.sheet(page)).toBeVisible();
});

test("Share my week links to goodserving.app", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const status = await page.evaluate(async () => { // a goal day, so Progress offers the card
    const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    const r = await fetch((window as any).APP_CONFIG.api + "/meals", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${localStorage.getItem("CapacitorStorage.token")}` },
      body: JSON.stringify({ day, quick: { name: "Steak and eggs", protein_g: 190, fiber_g: 4, calories: 1100 } }) });
    return r.status;
  });
  expect(status).toBeLessThan(300);
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  await UI.tabProgress(page).click();
  await page.locator("#screen #share-week").click();
  await page.locator("#sw-share").click();
  const text = () => page.evaluate(() => (window as any).__qa.calls.find((c: any) => c.plugin === "Share" && c.method === "share")?.args?.text || "");
  await expect.poll(text).toContain("https://goodserving.app/?src=share");
});

// The longer name (Dec 23) pushed "Day 1, with Goodserving" to the very edge of the card on You.
test("the three numbers on You stay inside their card on a small phone", async ({ app: page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.locator('#tabs [data-tab="settings"]').click();
  const stats = page.locator("#screen .stats").first();
  await expect(stats).toBeVisible();
  const over = await stats.evaluate((el) => Math.max(...[...el.children].map((c) => c.getBoundingClientRect().right)) - el.getBoundingClientRect().right);
  expect(over).toBeLessThanOrEqual(1);
});

// Apple, Dec 23 (1.4.1): this sheet quoted a study by name only, with nothing to open.
test("the plan for holding steady links the study it quotes and the advice behind its steps", async ({ app: page }) => {
  await signUpAndSetup(page, { weight: "170", goal: "170" }); await dismissPaywall(page);
  await page.locator('#tabs [data-tab="progress"]').click();
  await page.locator("#screen").getByRole("button", { name: /plan to hold steady/i }).click();
  const links = UI.sheet(page).locator(".sources a");
  await expect(links).toHaveCount(2);
  await expect(links.first()).toHaveAttribute("href", "https://pmc.ncbi.nlm.nih.gov/articles/PMC9542252/");
  await expect(links.last()).toHaveAttribute("href", "https://pmc.ncbi.nlm.nih.gov/articles/PMC12304835/");
});
