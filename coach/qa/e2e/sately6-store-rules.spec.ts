// Apple and Google rules found on Dec 24 by the check of build 2612250013 and its Android twin 515537.
import { test, expect, signUpAndSetup, dismissPaywall, statsOn } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const calls = (page: Page, m: string) => page.evaluate((m) => (window as any).__qa.calls.filter((c: any) => c.method === m).length, m);
const progress = async (page: Page) => { await UI.tabProgress(page).click(); await page.locator("#screen #addph").click(); };

test.describe("iPhone, photos and camera refused", () => {
  test.use({ qa: { camera: "denied" } });
  test("one photo can still be chosen, and the app never asks for the library", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await progress(page); await page.locator("#sheet #lib").click();
    await expect(UI.toast(page)).toContainText(/first photo saved/i);
    await expect(page.locator("[data-ph]")).toHaveCount(1);
    expect(await calls(page, "pick")).toBe(1);
    expect(await calls(page, "requestPermissions"), "no permission question").toBe(0); expect(await calls(page, "chooseFromGallery")).toBe(0);
  });
  test("a screenshot can be added to feedback", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.tabMe(page).click(); await page.locator("#screen #help").click(); await page.locator("#sheet #feedback").click();
    const label = page.locator("#fb-shot-l"), before = await label.innerText(); await page.locator("#fb-shot").click();
    await expect(label).not.toHaveText(before); expect(await calls(page, "requestPermissions")).toBe(0);
  });
});
test.describe("iPhone, the picker closed", () => {
  test.use({ qa: { camera: "cancel" } });
  test("nothing is saved and no error shows", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await progress(page); await page.locator("#sheet #lib").click(); await page.waitForTimeout(800);
    await expect(page.locator("[data-ph]")).toHaveCount(0); await expect(UI.toast(page)).toBeHidden();
  });
});

for (const platform of ["ios", "android"] as const) test.describe(`${platform}: delete the account`, () => {
  test.use({ qa: { platform } as any });
  test(platform === "ios" ? "the steps to take the app off the Apple Account come after" : "no Apple steps", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.tabMe(page).click(); await UI.deleteAccount(page).click(); await page.locator("#sheet #confirm").click();
    await expect(page.getByText("Account deleted")).toBeVisible();
    if (platform === "android") { await expect(page.getByText(/Sign in with Apple/)).toHaveCount(0); return; }
    await expect(page.locator("#sheet")).toContainText(/Did you use Sign in with Apple\?/); await expect(page.locator("#sheet")).toContainText(/iPhone Settings, tap your name, tap Sign in with Apple/);
    await expect(page.locator("#sheet a")).toHaveAttribute("href", "https://support.apple.com/en-us/102571");
    if (process.env.QA_SHOTS) for (const c of ["light", "dark"] as const) { await page.emulateMedia({ colorScheme: c }); await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.QA_SHOTS}/deleted-${c}.png` }); }
    await page.locator("#sheet [data-close]").last().click(); await expect(UI.getStarted(page)).toBeVisible();
  });
});

test.describe("Android says why before the system asks (Google, health apps)", () => {
  test.use({ qa: { platform: "android", speech: "a bowl of lentil soup", barcode: "012345678905" } as any, viewport: { width: 360, height: 780 } });
  test("microphone: Not now asks nothing, Continue asks, and it is said once", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page); await page.locator('#tabs [data-tab="coach"]').click();
    await page.locator("#mic").click(); await expect(page.locator("#sheet")).toContainText(/turn your words into text/);
    if (process.env.QA_SHOTS) for (const c of ["light", "dark"] as const) { await page.emulateMedia({ colorScheme: c }); await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.QA_SHOTS}/mic-${c}.png` }); }
    await page.locator("#sheet").getByRole("button", { name: "Not now" }).click(); await expect(page.locator("#sheet")).toBeHidden();
    expect(await calls(page, "requestPermissions")).toBe(0);
    await page.locator("#mic").click(); await page.locator("#why-go").click();
    await expect(page.locator("#cmsg")).toHaveValue(/lentil soup/);
    await page.locator("#cmsg").fill(""); await page.locator("#mic").click(); await page.waitForTimeout(400); await expect(page.locator("#sheet")).toBeHidden();
  });
  test("camera: the barcode scanner waits for Continue", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.addMeal(page).click(); await UI.scanBarcode(page).click();
    await expect(page.locator("#sheet")).toContainText(/uses your camera to scan barcodes/); expect(await calls(page, "scanBarcode")).toBe(0);
    await page.locator("#why-go").click(); await expect.poll(() => calls(page, "scanBarcode")).toBe(1);
  });
  test("camera: a progress photo waits for Continue", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await progress(page); await page.locator("#sheet #cam").click();
    await expect(page.locator("#why-go")).toBeVisible(); expect(await calls(page, "takePhoto")).toBe(0);
    await page.locator("#why-go").click(); await expect(page.locator("[data-ph]")).toHaveCount(1);
  });
  test("Manage subscription is in Account without a subscription", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page); await UI.tabMe(page).click(); await page.locator("#screen #acct").click();
    await expect(page.locator("#sheet").getByText("Manage subscription")).toBeVisible();
  });
});
test.describe("Android, microphone refused", () => {
  test.use({ qa: { platform: "android", speech: "denied" } as any });
  test("the words name an Android setting", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page); await page.locator('#tabs [data-tab="coach"]').click();
    await page.locator("#mic").click(); await page.locator("#why-go").click();
    await expect(UI.toast(page)).toContainText(/Permissions/); await expect(UI.toast(page)).not.toContainText(/Speech Recognition/);
  });
});

test("iPhone shows no extra sheet before the microphone: its own question has our words", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page); await page.locator('#tabs [data-tab="coach"]').click();
  await page.locator("#mic").click(); await expect.poll(() => calls(page, "requestPermissions")).toBeGreaterThan(0); await expect(page.locator("#why-go")).toHaveCount(0);
});

test("a crash report never carries words a person typed", async ({ app: page }) => {
  await page.route("**/config.js", async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace('sentryDsn: ""', 'sentryDsn: "https://k@crash.invalid/1"') }); });
  await page.addInitScript(() => { let real: any; Object.defineProperty(window, "Sentry", { configurable: true, get: () => real, set: (v) => { real = { ...v, init: (o: any) => { (window as any).__sentryOpts = o; }, close: () => {} }; } }); });
  await signUpAndSetup(page); await dismissPaywall(page); await statsOn(page);
  const out = await page.evaluate(() => { const send = (type: string, value: string) => (window as any).__sentryOpts.beforeSend({ message: value, extra: { value }, exception: { values: [{ type, value, stacktrace: { frames: [{ filename: "app.js?q=lentil" }] } }] } });
    return [send("SyntaxError", 'Unexpected token, "lentil soup" is not valid JSON'), send("Error", "lentil soup failed"), send("TypeError", "Cannot read properties of undefined (reading 'lentil')")]; });
  expect(JSON.stringify(out)).not.toMatch(/lentil/); expect(out[0].exception.values[0].type).toBe("SyntaxError");
  expect(out[2].exception.values[0].stacktrace.frames[0].filename, "the place in our code stays").toBe("app.js");
});

test("AI and privacy links the two health data pages, and steps carry the person's yes", async ({ app: page }) => {
  const sent: any[] = []; page.on("request", (r) => { if (r.url().endsWith("/api/events") && r.method() === "POST") sent.push(r.postDataJSON()); });
  await signUpAndSetup(page); await dismissPaywall(page); await statsOn(page);
  const saved = page.waitForResponse((r) => r.url().endsWith("/api/meals") && r.request().method() === "POST");
  await UI.easyLog(page, /protein shake/i).click(); await saved; await page.waitForTimeout(300); // a meal counts once it is saved, so leaving before that sends nothing yet
  await page.evaluate(() => { Object.defineProperty(document, "visibilityState", { value: "hidden", configurable: true }); document.dispatchEvent(new Event("visibilitychange")); });
  await expect.poll(() => sent.length).toBeGreaterThan(0); expect(sent.every((b) => b.share === true && b.optedIn === true)).toBe(true);
  await UI.tabMe(page).click(); await page.locator("#screen #ai").click();
  await expect(page.locator('#sheet a[href$="/health-data-privacy"]')).toBeVisible(); await expect(page.locator('#sheet a[href$="/nevada-health-data-privacy"]')).toBeVisible();
});
