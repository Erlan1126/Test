// Row 40: Continue with Google, iPhone and Android. Google itself is a stand-in: test tokens signed by harness/stubs.mjs.
import { test, expect, STUB, SERVER } from "./fixtures";
import { UI } from "./ui";
import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";

const CONFIG = readFileSync(new URL("../../app/www/config.js", import.meta.url), "utf8");
const IDS = { ios: "qa-ios.apps.googleusercontent.com", web: "qa-web.apps.googleusercontent.com" };
const setUp = async (page: Page) => {
  await page.exposeFunction("__qaGoogleToken", async (claims: object) => (await (await fetch(`${STUB}/__apple/token`, { method: "POST", body: JSON.stringify({ iss: "https://accounts.google.com", email_verified: true, ...claims }) })).json()).token);
  await page.route(/\/config\.js/, async (r) => { const f = await r.fetch(); await r.fulfill({ contentType: "text/javascript", body: (await f.text()).replace(/googleIos: "[^"]*"/, `googleIos: "${IDS.ios}"`).replace(/googleWeb: "[^"]*"/, `googleWeb: "${IDS.web}"`) }); });
};
const who = (n: string) => { const run = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`; return { sub: `g-${n}-${run}`, email: `${n}-${run}@gmail.com` }; };
const calls = (page: Page, method: string) => page.evaluate((m) => (window as any).__qa.calls.filter((c: any) => c.plugin === "SocialLogin" && c.method === m).map((c: any) => c.args), method);
const token = (page: Page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const g = (page: Page) => page.locator("#google");

test("the button shows with the shipped ids, and never without them", async ({ app: page }) => {
  expect(CONFIG).toMatch(/googleIos: "[\w-]+\.apps\.googleusercontent\.com", googleWeb: "[\w-]+\.apps\.googleusercontent\.com"/);
  await page.goto("/"); await UI.haveAccount(page).click(); await expect(g(page)).toBeVisible();
  await page.route(/\/config\.js/, async (r) => { const f = await r.fetch(); await r.fulfill({ contentType: "text/javascript", body: (await f.text()).replace(/google(Ios|Web): "[^"]*"/g, 'google$1: ""') }); });
  await page.reload(); await UI.haveAccount(page).click(); await expect(page.locator("#apple")).toBeVisible(); await expect(g(page)).toHaveCount(0);
});

for (const platform of ["ios", "android"] as const) test.describe(platform, () => {
  const new1 = who("new");
  test.use({ qa: { platform, google: { claims: { ...new1, aud: platform === "ios" ? IDS.ios : IDS.web }, profile: { givenName: "Rae" } } } as any });
  test(`${platform}: the button sits in the right place, and a new person goes on to setup, then comes back to the same account`, async ({ app: page }) => {
    await setUp(page); await page.goto("/"); await UI.getStarted(page).click();
    await expect(g(page)).toHaveAccessibleName("Continue with Google");
    const at = async (s: string) => (await page.locator(s).boundingBox())!;
    const google = await at("#google");
    if (platform === "ios") { const apple = await at("#apple"); expect(google.y).toBeGreaterThan(apple.y + apple.height); expect(Math.round(google.height)).toBe(Math.round(apple.height)); expect(google.width).toBe(apple.width); }
    else await expect(page.locator("#apple")).toHaveCount(0);
    expect((await at("#email")).y).toBeGreaterThan(google.y + google.height);
    await g(page).click(); await expect(page.locator(".steps")).toBeVisible();
    const [init] = await calls(page, "initialize"); expect(init).toEqual({ google: platform === "ios" ? { iOSClientId: IDS.ios } : { webClientId: IDS.web } });
    const [ask] = await calls(page, "login"); expect(ask).toEqual({ provider: "google", options: { nonce: expect.stringMatching(/^[0-9a-f]{64}$/) } }); // nothing more than name, email and profile
    expect((await calls(page, "logout")).length).toBe(1);
    const me = async () => (await (await fetch(`${SERVER}/api/me`, { headers: { authorization: `Bearer ${await token(page)}` } })).json());
    const first = await me(); expect(first).toMatchObject({ name: "Rae", email: new1.email });
    await page.evaluate(() => { localStorage.clear(); localStorage.setItem("introSeen", "1"); });
    await page.goto("/"); await UI.haveAccount(page).click(); await g(page).click(); await expect.poll(() => token(page)).toBeTruthy();
    expect((await me()).email).toBe(first.email);
  });
});

test("cancelling shows nothing, and the email form still works", async ({ app: page }) => {
  await setUp(page); await page.goto("/"); await UI.haveAccount(page).click(); await g(page).click(); await page.waitForTimeout(400);
  await expect(page.locator("#err")).toHaveText(""); await expect(g(page)).toBeEnabled(); expect(await token(page)).toBeNull();
});

test.describe(() => {
  test.use({ qa: { google: "error" } as any });
  test("a failed try says so in plain words", async ({ app: page }) => {
    await setUp(page); await page.goto("/"); await UI.haveAccount(page).click(); await g(page).click();
    await expect(page.locator("#err")).toHaveText("Sign in with Google didn't finish. Please try again.");
  });
});

test.describe(() => {
  const run = Date.now().toString(36), email = `taken-${run}@example.com`;
  test.use({ qa: { google: { claims: { sub: `g-taken-${run}`, email, aud: IDS.ios } } } as any });
  test("an address Google can't vouch for never opens someone's account: the message shows on Log in", async ({ app: page }) => {
    await fetch(`${SERVER}/api/auth/signup`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password: "their own pass 1", name: "Own" }) });
    await setUp(page); await page.goto("/"); await UI.haveAccount(page).click(); await g(page).click();
    await expect(page.locator("#err")).toContainText(/already has an account/i); expect(await token(page)).toBeNull();
  });
});

test.describe(() => {
  const run = Date.now().toString(36);
  test.use({ qa: { google: { claims: { sub: `g-none-${run}`, email: `none-${run}@example.com`, aud: IDS.ios } } } as any });
  test("someone without an address on file sees Signed in with Google, not a made-up address", async ({ app: page }) => {
    await setUp(page); await page.goto("/"); await UI.haveAccount(page).click(); await g(page).click(); await expect.poll(() => token(page)).toBeTruthy();
    await fetch(`${SERVER}/api/me`, { headers: { authorization: `Bearer ${await token(page)}` } });
    const shown = await page.evaluate(async () => (await (await fetch((window as any).APP_CONFIG.api + "/me", { headers: { authorization: `Bearer ${localStorage.getItem("CapacitorStorage.token")}` } })).json()).email);
    expect(shown).toMatch(/@google\..*\.invalid$/);
  });
});

// Pictures for the look review: QA_SHOTS=<folder>.
if (process.env.QA_SHOTS) for (const platform of ["ios", "android"] as const) for (const scheme of ["light", "dark"] as const) test.describe(() => {
  test.use({ colorScheme: scheme, deviceScaleFactor: 2, viewport: platform === "ios" ? { width: 390, height: 844 } : { width: 360, height: 780 }, qa: { platform } as any });
  test(`pictures ${platform} ${scheme}`, async ({ app: page }) => {
    await setUp(page); await page.goto("/"); await UI.getStarted(page).click(); await expect(g(page)).toBeVisible(); await page.waitForTimeout(900);
    await page.screenshot({ path: `${process.env.QA_SHOTS}/${platform}-${scheme}-google-signup.png` });
    await page.goto("/"); await UI.haveAccount(page).click(); await expect(g(page)).toBeVisible(); await page.waitForTimeout(900);
    await page.screenshot({ path: `${process.env.QA_SHOTS}/${platform}-${scheme}-google-login.png` });
  });
});
