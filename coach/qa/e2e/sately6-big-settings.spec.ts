// Big update, second group: settings that follow the account (row 8), a long gap without a shot (16), offline words (18),
// what stays free and the trial's dates (10, 12), very large text (17).
import { test, expect, signUpAndSetup, dismissPaywall, openPro, login, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const token = (page: Page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const head = async (page: Page) => ({ authorization: `Bearer ${await token(page)}`, "content-type": "application/json" });
type Saved = { rev: number; settings: Record<string, any> };
const saved = async (page: Page): Promise<Saved> => (await fetch(`${SERVER}/api/settings`, { headers: await head(page) })).json();
const put = async (page: Page, set: object) => { const r = await fetch(`${SERVER}/api/settings`, { method: "PUT", headers: await head(page), body: JSON.stringify({ rev: (await saved(page)).rev, set }) }); expect(r.ok).toBe(true); };
const prefs = (page: Page) => page.evaluate(() => { const k = Object.keys(localStorage).find((x) => /^CapacitorStorage\.prefs:\d|^CapacitorStorage\.prefs:(?!none)/.test(x))!; return JSON.parse(localStorage.getItem(k)!); });
const setUnit = async (page: Page, name: RegExp) => { await UI.tabMe(page).click(); await page.locator("#units").click(); await UI.sheet(page).getByRole("radio", { name }).click(); await page.keyboard.press("Escape"); await expect(UI.sheet(page)).toBeHidden(); };
const dayAt = (page: Page, n: number) => page.evaluate((k) => { const d = new Date(); d.setDate(d.getDate() + k); return d.toLocaleDateString("en-CA"); }, n);

test("a new account sends no settings until something is chosen, then only that", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await page.waitForTimeout(1500);
  expect((await saved(page)).settings.schedule).toBeUndefined();
  await setUnit(page, /kilograms/i);
  await expect.poll(async () => (await saved(page)).settings.measure).toEqual({ w: "kg" });
});

test("a change made offline arrives when the phone is back", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await page.waitForTimeout(1500);
  await page.route("**/api/**", (r) => r.abort("internetdisconnected"));
  await setUnit(page, /milliliters/i); await page.waitForTimeout(1500);
  await page.unroute("**/api/**");
  expect((await saved(page)).settings.measure).toBeUndefined();
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  await expect.poll(async () => (await saved(page)).settings.measure).toEqual({ v: "ml" });
});

test("two phones: each keeps the other's change", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await setUnit(page, /kilograms/i);
  await expect.poll(async () => (await saved(page)).settings.measure).toEqual({ w: "kg" });
  // The other phone picks a schedule while this one, still on the old copy, changes the glass.
  await put(page, { schedule: { weekdays: [1, 4] } });
  await page.locator("#units").click(); await UI.sheet(page).locator('[data-key="glass"] [data-v="12"]').click(); await page.keyboard.press("Escape");
  await expect.poll(async () => (await saved(page)).settings).toMatchObject({ measure: { w: "kg" }, schedule: { weekdays: [1, 4] }, glass: 12 });
  await expect.poll(async () => (await prefs(page)).schedule).toEqual({ weekdays: [1, 4] });
});

test("a server that doesn't know settings yet changes nothing for the person", async ({ app: page }) => {
  await page.route("**/api/settings", (r) => r.fulfill({ status: 404, contentType: "application/json", body: "{}" }));
  const address = await signUpAndSetup(page); await dismissPaywall(page); await setUnit(page, /kilograms/i);
  await page.reload(); await UI.tabMe(page).click(); await expect(page.locator("#units")).toContainText("kg");
  await expect(UI.toast(page)).toBeHidden(); expect(address).toBeTruthy();
});

test("signing in on a new phone: reminders follow the schedule and times kept on the account", async ({ app: page }) => {
  const address = await signUpAndSetup(page); await dismissPaywall(page); await page.waitForTimeout(1200);
  await fetch(`${SERVER}/api/logs`, { method: "POST", headers: await head(page), body: JSON.stringify({ day: await dayAt(page, -2), kind: "shot", label: "2.5 mg · Left belly" }) });
  await put(page, { schedule: { every: 10 }, reminderTimes: { dose: "20:30" } });
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem("introSeen", "1"); });
  await login(page, address); await expect(UI.tabToday(page)).toBeVisible();
  const due = await dayAt(page, 8);
  await expect.poll(() => page.evaluate(() => { const n = (window as any).__qa.calls.filter((c: any) => c.plugin === "LocalNotifications" && c.method === "schedule").flatMap((c: any) => c.args.notifications).filter((x: any) => x.id === 1).pop()?.schedule.on; return n && `${n.year}-${String(n.month).padStart(2, "0")}-${String(n.day).padStart(2, "0")} ${n.hour}:${n.minute}`; })).toBe(`${due} 20:30`);
});

test("offline Coach message has the Try again it talks about", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.evaluate(() => { const k = Object.keys(localStorage).find((x) => /^CapacitorStorage\.me:/.test(x))!; const uid = k.split(":")[1]; localStorage.setItem(`CapacitorStorage.chat:${uid}`, JSON.stringify([{ role: "user", text: "What now?", at: Date.now(), cid: "c1" }, { role: "note", kind: "offline", title: "You're offline", text: "You can also tap Try again.", for: "c1", at: Date.now() }])); });
  await page.reload(); await page.locator('#tabs [data-tab="coach"]').click();
  await expect(page.locator(".bubble.note").getByRole("button", { name: "Try again" })).toBeVisible();
});

for (const [os, back] of [["ios", 2], ["android", 1]] as const) test.describe(os, () => {
  test.use({ qa: { platform: os } as any, viewport: { width: 375, height: 667 } });
  test("the trial says when it charges and the last day to cancel, beside the button", async ({ app: page }) => {
    await signUpAndSetup(page); await openPro(page);
    const on = (n: number) => page.evaluate((k) => { const d = new Date(); d.setDate(d.getDate() + k); return d.toLocaleDateString("en-US", { month: "short", day: "numeric" }); }, n);
    const line = page.locator(".pw-renew"), ends = await on(7), by = await on(7 - back);
    await expect(line).toHaveText(`7 days free, then $79.99 a year from ${ends}.Renews automatically. Cancel by ${by} and you pay nothing.`);
    await expect(page.locator(".timeline>div:last-child")).toHaveText(`${ends}$79.99, unless you cancel by ${by}.`);
    await expect(line).toBeInViewport({ ratio: 1 });
    await expect(UI.sheet(page)).toContainText("Stays free: food search, barcodes, your usuals, all tracking");
    await UI.planMonthly(page).click(); await expect(line).toHaveText("Billed today. Renews every month. No free trial.");
  });
});
