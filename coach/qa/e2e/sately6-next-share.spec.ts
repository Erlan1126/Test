// "Share usage stats" (You, AI and privacy) starts off (Apple 5.1.1(ii), Dec 24): no usage step, crash report or
// "where did you hear" answer leaves the phone before the person turns it on, and none after it is turned off.
import { test, expect, signUpAndSetup, dismissPaywall, statsOn, openPro } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

type Body = { share?: boolean; anon_id: string; events: { name: string }[] };
function watch(page: Page) { const got: Body[] = []; page.on("request", (r) => { if (r.url().endsWith("/api/events") && r.method() === "POST") got.push(r.postDataJSON()); }); return got; }
const flush = async (page: Page) => {
  await page.evaluate(() => { const set = (v: string) => { Object.defineProperty(document, "visibilityState", { value: v, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }; set("hidden"); set("visible"); });
  await page.waitForTimeout(400);
};
const calls = (page: Page, m: string) => page.evaluate((m) => (window as any).__qa.calls.filter((c: any) => c.method === m).length, m);
const names = (b: Body[]) => b.flatMap((x) => x.events.map((e) => e.name));
/** Counts Sentry starting and stopping, without sending anything. */
const spySentry = async (page: Page) => {
  // The harness blanks the crash-report address, which would keep Sentry off for the wrong reason: give it a fake one.
  await page.route("**/config.js", async (r) => { const res = await r.fetch(); const body = (await res.text()).replace('sentryDsn: ""', 'sentryDsn: "https://k@crash.invalid/1"'); expect(body).toContain("crash.invalid"); await r.fulfill({ response: res, body }); });
  await page.addInitScript(() => {
  (window as any).__sentry = [];
  let real: any; Object.defineProperty(window, "Sentry", { configurable: true, get: () => real, set: (v) => { real = { ...v, init: () => (window as any).__sentry.push("init"), close: () => (window as any).__sentry.push("close") }; } });
  });
};
const sentry = (page: Page) => page.evaluate(() => (window as any).__sentry as string[]);
async function toggle(page: Page, on: boolean) {
  await UI.tabMe(page).click(); await page.locator("#screen #ai").click();
  await page.locator("#sheet label.toggle", { has: page.locator("#share") }).click();
  await (on ? expect(page.locator("#share")).toBeChecked() : expect(page.locator("#share")).not.toBeChecked());
  await page.locator("#sheet [data-close]").last().click(); await expect(page.locator("#sheet")).toBeHidden();
  await UI.tabToday(page).click();
}

test("a fresh install, sign-up, setup, a meal and the Pro page: nothing is counted and Apple's ad code never runs", async ({ app: page }) => {
  await spySentry(page);
  const got = watch(page);
  await page.goto("/"); await expect(UI.getStarted(page)).toBeVisible(); await flush(page);
  await signUpAndSetup(page); await dismissPaywall(page); await flush(page);
  await openPro(page); await flush(page);
  expect(got).toEqual([]);
  expect(await sentry(page), "crash reports not started").toEqual([]);
  expect(await calls(page, "configure"), "Pro still works: RevenueCat started").toBeGreaterThan(0);
  const setups = await page.evaluate(() => (window as any).__qa.calls.filter((c: any) => c.plugin === "Purchases" && c.method === "configure").map((c: any) => (c.args ?? c.arg ?? c.data)));
  for (const c of setups) expect(JSON.stringify(c), "RevenueCat gets no phone ID").toContain('"deviceIdentifierCollectionMode":"MANUAL_ONLY"');
  expect(await calls(page, "enableAdServicesAttributionTokenCollection")).toBe(0);
});

test("on: only steps from then on are sent, also after a restart; off: nothing more", async ({ app: page }) => {
  await spySentry(page);
  const got = watch(page);
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.tabMe(page).click(); await page.locator("#screen #ai").click();
  await expect(page.locator("#share"), "starts off").not.toBeChecked();
  await expect(UI.sheet(page).getByText(/never what you eat, your weight or your medicine/i)).toBeVisible();
  await page.locator("#sheet [data-close]").last().click(); await expect(page.locator("#sheet")).toBeHidden();
  await toggle(page, true); await flush(page);
  expect(names(got), "steps from before the yes are not sent later").toEqual([]);
  expect(await sentry(page)).toEqual(["init"]);
  await UI.easyLog(page).click();
  await expect.poll(async () => { await flush(page); return names(got); }, { timeout: 10_000 }).toContain("meal_logged");
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  await expect.poll(async () => { await flush(page); return names(got); }, { timeout: 10_000 }).toContain("app_open");
  await UI.easyLog(page).click(); await page.waitForTimeout(300);
  await toggle(page, false);
  const before = got.length;
  await UI.easyLog(page).click(); await page.waitForTimeout(300); await flush(page);
  expect(got.length).toBe(before);
  expect(await sentry(page)).toEqual(["init", "close"]);
});

test("someone who already had the app and never touched the switch: off after the update", async ({ app: page }) => {
  const got = watch(page);
  await signUpAndSetup(page); await dismissPaywall(page);
  const stored = await page.evaluate(() => { const k = Object.keys(localStorage).find((x) => /prefs:/.test(x))!; return JSON.parse(localStorage.getItem(k)!); });
  expect("shareStats" in stored, "the old version stored nothing until the switch was tapped").toBe(false);
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  await UI.easyLog(page).click(); await flush(page);
  expect(got).toEqual([]);
});

test("the next person on the same phone doesn't inherit the yes", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await statsOn(page);
  await UI.easyLog(page).click(); await page.waitForTimeout(300); // a step still waiting when they log out
  await UI.tabMe(page).click(); await UI.logOut(page).click(); await expect(UI.getStarted(page)).toBeVisible();
  const got = watch(page);
  await signUpAndSetup(page, { stay: true }); await dismissPaywall(page);
  await UI.easyLog(page).click(); await flush(page);
  expect(got).toEqual([]);
  await UI.tabMe(page).click(); await page.locator("#screen #ai").click();
  await expect(page.locator("#share")).not.toBeChecked();
});
