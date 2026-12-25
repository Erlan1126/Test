// Goodserving for Android / Google Play (his yes, Dec 19 2026). The same screens run on both phones; these tests run them
// as Android and check that nothing reads like an iPhone: no Apple sign-in, no Apple code sheet, Google Play wording
// and links, Health Connect held back until Google approves it, and a back button that never dead-ends.
import { test, expect, signUpAndSetup, dismissPaywall, openPro, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const IPHONE_WORDS = /apple|app store|iphone|itunes|itms/i;
const back = (page: Page) => page.evaluate(() => (window as any).__qa.back());
const tab = (page: Page, name: string) => page.locator(`#tabs [data-tab="${name}"]`);

test.describe("Android", () => {
  test.use({ qa: { platform: "android" } });

  test("sign up and log in offer email only, with no Apple button", async ({ app: page }) => {
    await page.goto("/");
    await UI.haveAccount(page).click();
    await expect(UI.emailField(page)).toBeVisible();
    await expect(page.locator("#apple")).toHaveCount(0);
    await expect(page.locator("#screen")).not.toContainText(IPHONE_WORDS);
  });

  test("Pro: Google account wording, no code redemption, and nothing that names Apple", async ({ app: page }) => {
    await signUpAndSetup(page);
    await openPro(page);
    const sheet = page.locator("#sheet");
    await expect(sheet.locator(".legal").first()).toContainText(/charged to your Google account/i);
    await expect(sheet.locator(".legal").first()).toContainText(/in Google Play, your profile, Payments and subscriptions/i);
    await expect(sheet.locator("#pw-redeem")).toHaveCount(0);
    await expect(sheet.locator("#pw-restore")).toBeVisible();
    await expect(sheet).not.toContainText(IPHONE_WORDS);
  });

  test("You: no Health row until Google approves it, and no iPhone words on any tab", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    for (const t of ["today", "coach", "progress", "settings"]) {
      await tab(page, t).click();
      await expect(tab(page, t)).toHaveAttribute("aria-current", "page");
      await expect(page.locator("#screen")).not.toContainText(IPHONE_WORDS);
    }
    await expect(page.locator("#hk")).toHaveCount(0);
    await expect(page.locator("#activity .act-card")).toHaveCount(0);
    const calls = await page.evaluate(() => (window as any).__qa.calls.filter((c: any) => c.plugin === "Health").length);
    expect(calls).toBe(0);
  });

  test("the back button closes a sheet, then returns to Today, then leaves the app", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await tab(page, "settings").click();
    await page.locator("#units").click();
    await expect(page.locator("#sheet")).toBeVisible();
    await back(page);
    await expect(page.locator("#sheet")).toBeHidden();
    await expect(tab(page, "settings")).toHaveAttribute("aria-current", "page");
    await back(page);
    await expect(tab(page, "today")).toHaveAttribute("aria-current", "page");
    const left = () => page.evaluate(() => (window as any).__qa.calls.filter((c: any) => c.plugin === "App" && c.method === "minimizeApp").length);
    expect(await left()).toBe(0);
    await back(page);
    expect(await left()).toBe(1);
  });
});

test("iPhone is unchanged: Apple sign-in is offered and no back-button listener is set", async ({ app: page }) => {
  await page.goto("/");
  await UI.haveAccount(page).click();
  await expect(page.locator("#apple")).toBeVisible();
  const listeners = await page.evaluate(() => (window as any).__qa.calls.filter((c: any) => c.plugin === "App").length);
  expect(listeners).toBe(0);
});

// His Samsung (photo, Dec 23 2026, L78): 360 px wide, dark, and a new web view that runs the page under the clock. The gate had
// no phone like it (360 px, room under the clock), so four faults reached him. Every tab, scrolled to its end, light and dark.
for (const colorScheme of ["dark", "light"] as const) test.describe(`Samsung size, ${colorScheme}`, () => {
  test.use({ qa: { platform: "android" }, viewport: { width: 360, height: 780 }, colorScheme, reducedMotion: "reduce" });
  // Colours of the screen as drawn, one row per CSS pixel: at the left edge (outside every card) and across the clock's strip.
  const look = async (page: Page) => {
    const png = (await page.screenshot({ scale: "css" })).toString("base64");
    return page.evaluate(async (b64) => {
      const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode();
      const c = document.createElement("canvas"); c.width = img.width; c.height = img.height;
      const x = c.getContext("2d")!; x.drawImage(img, 0, 0);
      const at = (px: number, py: number) => [...x.getImageData(px, py, 1, 1).data].slice(0, 3);
      return { edge: Array.from({ length: img.height }, (_, y) => at(3, y)), strip: Array.from({ length: 30 }, (_, y) => Array.from({ length: 36 }, (_, i) => at(i * 10, y))) };
    }, png);
  };
  const gap = (a: number[], b: number[]) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

  test("no box behind the logo, nothing under the clock, and Today's cards line up", async ({ app: page }) => {
    await page.addInitScript(() => { const set = () => document.documentElement.style.setProperty("--safe-area-inset-top", "36px"); // what Capacitor sets on such a phone
      if (document.documentElement) set(); addEventListener("DOMContentLoaded", set); });
    await signUpAndSetup(page); await dismissPaywall(page);
    const token = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
    const day = new Date(Date.now() - 8 * 864e5).toLocaleDateString("en-CA");
    const r = await fetch(`${SERVER}/api/logs`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ day, kind: "shot", label: "Belly, left" }) });
    expect(r.ok).toBe(true);
    await page.reload();
    await expect(page.getByText("8 days since your last shot")).toBeVisible();

    const button = page.locator("#shot"), lines = await button.evaluate((b) => { const g = document.createRange(); g.selectNodeContents(b); return new Set([...g.getClientRects()].map((q) => Math.round(q.top))).size; });
    expect.soft(lines, "Log shot fits on one line").toBe(1);
    const tops = await page.locator(".duo .tile > b:not(.big-num)").evaluateAll((l) => l.map((b) => b.getBoundingClientRect().top));
    expect.soft(Math.abs(tops[0] - tops[1]), "Strength and Weigh in sit at the same height").toBeLessThan(1.5);
    await expect.soft(page.locator(".week .now span"), "an overdue card does not fill today as day 1").toHaveCSS("background-color", "rgba(0, 0, 0, 0)");

    for (const t of ["today", "progress", "settings"]) {
      await tab(page, t).click();
      await expect(page.locator(t === "settings" ? ".you-foot" : ".tab-foot")).toBeAttached();
      await page.waitForLoadState("networkidle");
      await page.evaluate(() => window.scrollTo(0, 1e6));
      await expect(page.locator("html")).toHaveClass(/scrolled/);
      await page.waitForTimeout(900); // the sky dissolves into water
      const { edge, strip } = await look(page);
      const step = edge.map((c, y) => (y > 60 ? gap(c, edge[y - 1]) : 0)), worst = Math.max(...step);
      expect.soft(worst, `${t}: the background changes in one hard step at y=${step.indexOf(worst)}`).toBeLessThanOrEqual(6);
      const rows = strip.map((row) => Math.max(...row.map((c) => gap(c, row[0]))));
      expect.soft(Math.max(...rows), `${t}: something shows through behind the clock`).toBeLessThanOrEqual(6);
    }
  });
});

// QA Dec 24 (L83): Android paints see-through fills solid. "Some protein" (42% of the accent) came out as the goal's own colour.
for (const colorScheme of ["dark", "light"] as const) test.describe(`Progress colours, ${colorScheme}`, () => {
  test.use({ qa: { platform: "android" }, viewport: { width: 360, height: 780 }, colorScheme, reducedMotion: "reduce" });
  test("a day with some protein never looks like a day that reached the goal, and stays a solid fill", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    const token = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
    for (const [n, protein_g] of [[1, 190], [2, 30], [3, 190], [4, 40]]) {
      const day = new Date(Date.now() - n * 864e5).toLocaleDateString("en-CA");
      const r = await fetch(`${SERVER}/api/meals`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ day, quick: { name: "Chicken", protein_g, fiber_g: 0, calories: 400 } }) });
      expect(r.ok).toBe(true);
    }
    await page.reload(); await tab(page, "progress").click();
    await expect(page.locator(".grid28 .some").first()).toBeAttached();
    await page.waitForTimeout(300); // the Android repaint runs on the next frame
    const rgba = async (sel: string) => (await page.locator(sel).first().evaluate((e) => getComputedStyle(e).backgroundColor)).match(/^rgba?\(([^)]+)\)$/)![1].split(",").map(Number);
    for (const [some, goal] of [[".grid28 .some", ".grid28 .hit"], [".grid28-key i.some", ".grid28-key i.hit"], [".bars div:not(.hit)", ".bars div.hit"]]) {
      const a = await rgba(some), b = await rgba(goal);
      expect.soft(a[3] ?? 1, `${some} is solid, so the web view keeps no stale copies`).toBe(1);
      expect.soft(Math.max(...a.slice(0, 3).map((v, i) => Math.abs(v - b[i]))), `${some} is clearly not the goal colour`).toBeGreaterThan(60);
    }
  });
});

// Dec 23 hunt: a small pop-up covers the tab bar fully, whatever the phone leaves free at the bottom (Android gestures 24, iPhone 34, buttons 48).
test("no slice of the tab bar shows under a small pop-up (L78)", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.locator('#tabs [data-tab="settings"]').click();
  await page.locator("#screen").getByRole("button", { name: /^units/i }).click();
  await expect(page.locator("#sheet .panel")).toBeVisible();
  for (const safe of [0, 24, 34, 48]) {
    const gap = await page.evaluate(async (s) => {
      document.documentElement.style.setProperty("--safe-bottom", `${s}px`); await new Promise((r) => setTimeout(r, 500));
      return document.querySelector("#tabs")!.getBoundingClientRect().bottom - document.querySelector("#sheet .panel")!.getBoundingClientRect().bottom;
    }, safe);
    expect.soft(gap, `${safe} px free at the bottom`).toBeLessThanOrEqual(0);
  }
});

// Dec 23 hunt: after logging a shot, "Logged" filled the row and "Shot day" stood one letter per line. No picture shows a logged shot day.
for (const width of [360, 393, 430]) test(`a logged shot leaves room for its title, ${width} px`, async ({ app: page }) => {
  await page.setViewportSize({ width, height: 800 });
  await signUpAndSetup(page); await dismissPaywall(page);
  const token = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
  const r = await fetch(`${SERVER}/api/logs`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ day: new Date().toLocaleDateString("en-CA"), kind: "shot", label: "Belly, left" }) });
  expect(r.ok).toBe(true);
  await page.reload();
  const pill = page.locator("#shot-edit"), title = page.locator(".weekhead", { has: pill }).locator("b");
  await expect(pill).toBeVisible();
  const lines = await title.evaluate((b) => { const g = document.createRange(); g.selectNodeContents(b); return new Set([...g.getClientRects()].map((q) => Math.round(q.top))).size; });
  expect.soft(lines, "the title fits on one line").toBe(1);
  expect((await pill.boundingBox())!.width, "the Logged pill is only as wide as its words").toBeLessThan(140);
  expect.soft((await pill.boundingBox())!.height, "a full-size tap area").toBeGreaterThanOrEqual(44);
  await expect(page.locator(".week").getByRole("img", { name: "Shot day" }), "the week row says which day is the shot").toHaveCount(1);
});
