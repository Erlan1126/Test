// Trial reminder (Codex review of 9d65570, Dec 21): timed from the store-confirmed trial end with a 48-hour buffer,
// each store's own cancel path, and no timed promise when the end can't be confirmed or reminders are off.
import { test, expect, signUpAndSetup, openPro, PASSWORD } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const H = 3600e3;
const scheduled = (page: Page) => page.evaluate(() => (window as any).__qa.calls
  .filter((c: any) => c.plugin === "LocalNotifications" && c.method === "schedule")
  .flatMap((c: any) => c.args?.notifications || []).filter((n: any) => n.id === 4)
  .map((n: any) => ({ ...n, at: n.schedule?.at ? new Date(n.schedule.at).getTime() : null, on: n.schedule?.on || null })));

async function startTrial(page: Page) {
  const address = await signUpAndSetup(page);
  await openPro(page);
  await expect(UI.buy(page)).toHaveText(/start 7 days free/i);
  const t0 = Date.now();
  await page.evaluate((a) => { (window as any).__address = a; }, address);
  await UI.buy(page).click();
  await expect(UI.toast(page)).toContainText(/welcome to pro|couldn't confirm/i, { timeout: 15000 });
  return t0;
}

test("iPhone: the reminder is set 2 days before the store's trial end (moved earlier into waking hours), with Apple's cancel path", async ({ app: page }) => {
  const t0 = await startTrial(page);
  await expect.poll(async () => (await scheduled(page)).length).toBe(1);
  const [n] = await scheduled(page);
  expect(n.on, "an exact instant, not a calendar day").toBeNull();
  const end = t0 + 7 * 24 * H;
  expect(n.at).toBeLessThanOrEqual(end - 48 * H + 60e3);
  expect(n.at, "never more than a day earlier than 48 h").toBeGreaterThan(end - 72 * H);
  expect(n.at, "lands before Apple's 24-hour cutoff with a day to spare").toBeLessThan(end - 24 * H);
  const hour = await page.evaluate((ms) => new Date(ms).getHours(), n.at);
  expect(hour).toBeGreaterThanOrEqual(9); expect(hour).toBeLessThan(21);
  expect(n.body).toMatch(/Settings → your name → Subscriptions/);
  expect(n.body).toMatch(/cancel by/);
});

test.describe(() => {
  test.use({ qa: { trialEnd: "unknown" } });
  test("trial end can't be confirmed: no timed reminder, and Goodserving says where to check", async ({ app: page }) => {
    await startTrial(page);
    await expect(page.locator("#toast")).toContainText(/couldn't confirm it, so it won't send a reminder/i, { timeout: 15000 });
    expect(await scheduled(page)).toHaveLength(0);
  });
});

test.describe(() => {
  test.use({ qa: { notifications: "denied" } });
  test("reminders off: the paywall promises no reminder, none is scheduled, and Goodserving says so with where to cancel", async ({ app: page }) => {
    await signUpAndSetup(page);
    await openPro(page);
    await expect(UI.sheet(page)).not.toContainText(/2 days before your trial/i);
    await UI.buy(page).click();
    await expect(page.locator("#toast")).toContainText(/notifications are off, so Goodserving can't remind you.*Settings → your name → Subscriptions/i, { timeout: 15000 });
    expect(await scheduled(page)).toHaveLength(0);
  });
});

test.describe(() => {
  test.use({ qa: { platform: "android" } });
  test("Google Play: the Play Store subscription path, no 24-hour rule, and the paywall says cancel before then", async ({ app: page }) => {
    await signUpAndSetup(page);
    await openPro(page);
    await expect(UI.sheet(page)).toContainText(/about 2 days before your trial ends/i);
    await expect(UI.sheet(page)).toContainText(/unless you cancel by [A-Z][a-z]+\s\d+/);
    await expect(UI.sheet(page)).not.toContainText(/24 hours/i);
    await UI.buy(page).click();
    await expect.poll(async () => (await scheduled(page)).length, { timeout: 15000 }).toBe(1);
    const [n] = await scheduled(page);
    expect(n.body).toMatch(/Play Store → your profile → Payments & subscriptions → Subscriptions/);
    expect(n.body).not.toMatch(/Settings → your name/);
  });
});

for (const platform of ["ios", "android"] as const) test.describe(() => {
  test.use({ qa: { platform, scheduleFails: true } });
  test(`${platform}: the phone refuses the reminder: Goodserving says so and where to cancel, never silent`, async ({ app: page }) => {
    await signUpAndSetup(page);
    await openPro(page);
    await UI.buy(page).click();
    await expect(page.locator("#toast")).toContainText(/reminder couldn't be set, so Goodserving can't remind you/i, { timeout: 15000 });
    await expect(page.locator("#toast")).toContainText(platform === "ios" ? /Settings → your name → Subscriptions/ : /Payments & subscriptions/);
  });
});

test("a trial cancelled in the store: coming back to Goodserving drops the reminder; a running trial keeps it", async ({ app: page }) => {
  await startTrial(page);
  await expect.poll(async () => (await scheduled(page)).length).toBe(1);
  const back = (cancelled: boolean) => page.evaluate((c) => { const q = (window as any).__qa; q.pending = [{ id: 4 }]; q.trialCancelled = c; q.calls.length = 0; document.dispatchEvent(new Event("visibilitychange")); }, cancelled);
  const dropped = () => page.evaluate(() => (window as any).__qa.calls.some((c: any) => c.plugin === "LocalNotifications" && c.method === "cancel" && c.args?.notifications?.length === 1 && c.args.notifications[0].id === 4));
  const asked = () => page.evaluate(() => (window as any).__qa.calls.some((c: any) => c.method === "getCustomerInfo"));
  await back(false);
  await expect.poll(asked).toBe(true);
  await page.waitForTimeout(300);
  expect(await dropped()).toBe(false);
  await back(true);
  await expect.poll(dropped).toBe(true);
});

// QA, Dec 22: days later most people open Goodserving fresh, not from the background, so the check has to run then too.
test.describe(() => {
  test.use({ qa: { pending: [{ id: 4 }], trialCancelled: true } });
  test("a trial cancelled in the store: opening Goodserving fresh drops the reminder too", async ({ app: page }) => {
    await signUpAndSetup(page);
    await page.reload();
    await expect(UI.tabToday(page)).toBeVisible();
    await expect.poll(() => page.evaluate(() => (window as any).__qa.calls.some((c: any) => c.plugin === "LocalNotifications" && c.method === "cancel" && c.args?.notifications?.length === 1 && c.args.notifications[0].id === 4))).toBe(true);
  });
});

// QA, Dec 22: logging out clears every reminder on the phone, so logging back in has to set them again, or say it can't.
async function outAndIn(page: Page, address: string, cancelled = false) {
  await UI.tabMe(page).click(); await UI.logOut(page).click();
  await expect(UI.haveAccount(page)).toBeVisible();
  await page.evaluate((c) => { const q = (window as any).__qa; q.calls.length = 0; q.trialCancelled = c; }, cancelled);
  await UI.haveAccount(page).click();
  await UI.emailField(page).fill(address); await UI.passwordField(page).fill(PASSWORD); await UI.logIn(page).click();
  await expect(UI.tabToday(page)).toBeVisible();
}
const asked = (page: Page) => page.evaluate(() => (window as any).__qa.calls.some((c: any) => c.method === "getCustomerInfo"));
const everyday = (page: Page) => page.evaluate(() => (window as any).__qa.calls.some((c: any) => c.plugin === "LocalNotifications" && c.method === "schedule" && c.args?.notifications?.some((n: any) => n.id === 2 || n.id === 3)));

for (const cancelled of [false, true]) test(`logging out and back in on a ${cancelled ? "cancelled" : "running"} trial: everyday reminders return, the trial one ${cancelled ? "stays off" : "is set again"}`, async ({ app: page }) => {
  await startTrial(page);
  await expect.poll(async () => (await scheduled(page)).length).toBe(1);
  const [first] = await scheduled(page);
  const address = await page.evaluate(() => (window as any).__address);
  await outAndIn(page, address, cancelled);
  await expect.poll(() => everyday(page)).toBe(true);
  await expect.poll(() => asked(page)).toBe(true);
  if (cancelled) { await page.waitForTimeout(400); expect(await scheduled(page)).toHaveLength(0); return; }
  await expect.poll(async () => (await scheduled(page)).length).toBe(1);
  expect((await scheduled(page))[0].at).toBe(first.at);
});
