// 1.0.1 extras (his "All seven", Dec 15, Coding 2f118f3): a coach message keeps the day it was written, setup's
// source reaches RevenueCat as an attribute and media source, and the weight chart's honest scale.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const token = (p: Page) => p.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const api = async (p: Page, path: string, body?: unknown, method?: string) => {
  const r = await fetch(`${SERVER}/api${path}`, { method: method || (body ? "POST" : "GET"), headers: { "content-type": "application/json", authorization: `Bearer ${await token(p)}` }, body: body ? JSON.stringify(body) : undefined });
  return r.json().catch(() => ({}));
};
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

test.describe("Coach message keeps its day", () => {
  for (const [label, later, expectSame] of [["sent 7 minutes later, after midnight", 7 * 60e3, true], ["retried a day later", 21 * 3600e3, false]] as const) {
    test(`written at 11:55 PM, ${label}: the meal goes to ${expectSame ? "the day it was written" : "today"}`, async ({ app: page }) => {
      await page.clock.install({ time: new Date("2026-12-15T23:55:00-05:00") });
      await signUpAndSetup(page); await dismissPaywall(page);
      const days: string[] = []; let fail = true;
      await page.route("**/api/coach", async (r) => {
        if (r.request().method() !== "POST") return r.continue();
        days.push(r.request().postDataJSON()?.day);
        if (fail) return r.fulfill({ status: 400, contentType: "application/json", body: JSON.stringify({ error: "Something went wrong." }) });
        return r.continue();
      });
      await page.locator('[data-tab="coach"]').first().click();
      await page.locator("#cmsg").fill("I had two eggs and toast");
      await page.locator("#cmsg").press("Enter");
      const yes = page.locator("#aiyes");
      if (await yes.isVisible({ timeout: 3000 }).catch(() => false)) { await yes.click(); }
      await expect(page.locator("[data-retry]").last()).toBeVisible({ timeout: 10_000 });
      expect(days.at(-1)).toBe("2026-12-15");
      fail = false;
      await page.clock.fastForward(later);
      await page.locator("[data-retry]").last().click();
      await expect.poll(() => days.length).toBeGreaterThan(1);
      const today = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; });
      expect(today, "the clock really moved past midnight").not.toBe("2026-12-15");
      expect(days.at(-1)).toBe(expectSame ? "2026-12-15" : today);
    });
  }
});

test("setup's 'where did you hear' answer reaches RevenueCat as an attribute and the media source; skipping sends neither", async ({ app: page }) => {
  const calls = () => page.evaluate(() => (window as any).__qa.calls.filter((c: any) => c.plugin === "Purchases" && /setAttributes|setMediaSource|enableAdServices/.test(c.method)));
  await page.goto("/");
  await UI.getStarted(page).click();
  await UI.nameField(page).fill("Maria"); await UI.emailField(page).fill(`qa-src-${Date.now()}@example.com`); await UI.passwordField(page).fill("correct horse 42");
  await UI.createAccount(page).click();
  await UI.medicineSelect(page).selectOption("Zepbound"); await UI.next(page).click();
  await UI.weightNow(page).fill("212"); await UI.goalWeight(page).fill("170"); await UI.next(page).click();
  await UI.confirmProtein(page).click();
  await page.locator("#screen").getByRole("button", { name: /a friend/i }).click();
  await UI.remindersOn(page).click();
  await expect(UI.tabToday(page)).toBeVisible();
  await expect.poll(async () => (await calls()).map((c: any) => c.method)).toEqual(expect.arrayContaining(["setAttributes", "setMediaSource"]));
  const c = await calls();
  expect(c.find((x: any) => x.method === "setAttributes").args).toEqual({ source: "friend" });
  expect(c.find((x: any) => x.method === "setMediaSource").args).toEqual({ mediaSource: "friend" });
  // Nothing personal goes with it: only the chip's id.
  expect(JSON.stringify(c)).not.toMatch(/@|Maria|212/);

  // A second person who skips the question: no attribute, no media source.
  await page.evaluate(() => { localStorage.clear(); (window as any).__qa.calls.length = 0; });
  await signUpAndSetup(page);
  expect((await calls()).filter((x: any) => /setAttributes|setMediaSource/.test(x.method))).toEqual([]);
});

test.describe("Weight chart scale", () => {
  const chart = (page: Page) => page.evaluate(() => {
    const svg = document.querySelector("#screen svg.chart"); if (!svg) return null;
    const path = svg.querySelector("path:not(.area)")?.getAttribute("d") || svg.querySelector("path")?.getAttribute("d") || "";
    const ys = [...path.matchAll(/[ML][\d.]+ ([\d.-]+)/g)].map((m) => +m[1]);
    return { goal: !!svg.querySelector(".goal-line"), label: svg.querySelector(".lbl")?.textContent || "", nan: /NaN|Infinity/.test(svg.outerHTML), spread: Math.max(...ys) - Math.min(...ys), h: +(svg.getAttribute("viewBox") || "0 0 0 140").split(" ")[3] };
  });
  const seed = async (page: Page, lbs: number[], goal: number) => {
    for (let i = 0; i < lbs.length; i++) await api(page, "/logs", { day: ymd(new Date(Date.now() - (lbs.length - 1 - i) * 3 * 864e5)), kind: "weight", amount: lbs[i] });
    const me = await api(page, "/me");
    await api(page, "/me", { name: me.name, medication: me.medication, proteinGoal: me.proteinGoal, fiberGoal: me.fiberGoal, waterGoal: me.waterGoal, goalWeight: goal }, "PUT");
    await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
    await UI.tabProgress(page).click();
  };

  test("a far goal (170) doesn't flatten a real 6 lb loss, and isn't drawn", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await seed(page, [214, 213, 211.5, 210, 209, 208], 170);
    const c = await chart(page); expect(c).not.toBeNull();
    expect(c!.nan).toBe(false);
    expect(c!.goal, "170 is far below 208-214: no goal line").toBe(false);
    expect(c!.spread, "the loss shows as a real slope").toBeGreaterThan(c!.h * 0.25) // was about 14 of 140 when a 170 goal set the scale;
  });

  test("a near goal is drawn and labelled; a flat weight draws a flat line, not NaN", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await seed(page, [200, 200, 200, 200], 197);
    const c = await chart(page); expect(c).not.toBeNull();
    expect(c!.nan).toBe(false);
    expect(c!.spread).toBeLessThan(1);
    expect(c!.goal).toBe(true);
    expect(c!.label).toMatch(/Goal 197/);
  });
});
