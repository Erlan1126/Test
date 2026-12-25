// Shared setup for every gate test: the fake iPhone, a sealed network, and the "nothing looks broken"
// checks that run after every test (no JS errors, no server errors, nothing sent off the phone).
import { test as base, expect, type Page, type Locator, type ConsoleMessage } from "@playwright/test";
import { readFileSync } from "node:fs";
import { UI } from "./ui";

const SHIM = readFileSync(new URL("../harness/cap-shim.js", import.meta.url), "utf8");
const OFF = JSON.parse(readFileSync(new URL("../fixtures/openfoodfacts.json", import.meta.url), "utf8"));
export const SERVER = `http://localhost:${process.env.QA_SERVER_PORT || 3100}`;
export const STUB = "http://127.0.0.1:4010";

export type QaInit = Partial<{ platform: "ios" | "android"; camera: string; barcode: string | null; offerings: string; introEligible: boolean; trialEnd: string; scheduleFails: boolean; purchase: string; notifications: string; health: boolean; healthSteps: number[]; healthWorkouts: unknown[]; speech: string; apple: unknown; google: unknown; intro: boolean; firstPro: boolean; newAccount: boolean }>;
type Problems = { errors: string[]; external: string[]; serverErrors: string[] };

export const test = base.extend<{ qa: QaInit; problems: Problems; app: Page }>({
  qa: [{}, { option: true }],
  problems: async ({}, use) => { await use({ errors: [], external: [], serverErrors: [] }); },
  app: async ({ page, qa, problems }, use, testInfo) => {
    await page.addInitScript((init) => { (window as any).__qaInit = init; }, qa);
    await page.addInitScript(SHIM);
    // The first-launch logo reveal (spec 19) plays once per install. Journeys start from a fresh install, so
    // mark it seen unless a test asks for it (qa.intro): only e2e/launch-reveal.spec.ts tests the reveal itself.
    if (!qa.intro) await page.addInitScript(() => { try { localStorage.setItem("introSeen", "1"); } catch {} });
    // Next update item 7: Pro opens once, after the first logged meal. Journeys that aren't about it close it
    // with "Continue free" whenever it shows, as a person would; e2e/sately6-next-firstwin.spec.ts sets qa.firstPro.
    if (!qa.firstPro) await page.addLocatorHandler(page.locator("#sheet .nu-week"), async () => { await page.locator("#sheet #pw-free").click(); });
    // Pro plan 2 (Dec 21): an account made in 1.1.0 starts with no free AI checks. Journeys about meals and photos keep
    // running as someone who came from 1.0 with 3 checks left (they keep them), so the sign-up goes out without the
    // plan number, as 1.0 sends it. qa.newAccount = a person who starts in 1.1.0 (e2e/sately6-pro2.spec.ts, paywall).
    const from10 = !qa.newAccount;
    // Seal the network: the app may only talk to the local server. Open Food Facts gets fixtures.
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.hostname === "world.openfoodfacts.org") {
        const code = /product\/(\d+)/.exec(url.pathname)?.[1] || "";
        const body = OFF[code] ?? { status: 0, status_verbose: "product not found" };
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
      }
      if (from10 && url.hostname === "localhost" && route.request().method() === "POST" && /\/api\/auth\/(signup|apple|google)$/.test(url.pathname)) {
        const { plan, ...body } = route.request().postDataJSON() ?? {};
        return route.continue({ postData: JSON.stringify(body) });
      }
      if (["localhost", "127.0.0.1"].includes(url.hostname) || url.protocol === "data:" || url.protocol === "blob:") return route.continue();
      problems.external.push(`${route.request().method()} ${url.origin}${url.pathname}`);
      return route.abort("blockedbyclient");
    });
    page.on("pageerror", (e) => problems.errors.push(`page error: ${e.message}`));
    page.on("console", (m: ConsoleMessage) => {
      if (m.type() !== "error") return;
      const t = m.text();
      if (/net::ERR_INTERNET_DISCONNECTED|Failed to load resource: net::ERR_(BLOCKED_BY_CLIENT|INTERNET_DISCONNECTED)/.test(t)) return; // offline tests cause these on purpose
      if (/status of 4\d\d/.test(t)) return; // 4xx answers are expected in some journeys; their UI is checked instead
      problems.errors.push(`console error: ${t}`);
    });
    page.on("response", (r) => { if (r.status() >= 500) problems.serverErrors.push(`${r.status()} ${r.request().method()} ${r.url()}`); });
    // "Allow AI" twice failed to show and then passed in 670 tries (Dec 24), so a failure prints its last taps: what each
    // press, lift and click landed on, and where the sheet stood. A lift on another row than the press = the sheet moved.
    await page.addInitScript(() => {
      const L: string[] = ((window as any).__qaTaps = []);
      for (const t of ["pointerdown", "pointerup", "click"]) document.addEventListener(t, (e: any) => {
        const el = e.target.closest?.("button, a, input, textarea") || e.target, p = document.querySelector("#sheet .panel");
        L.push(`${Math.round(performance.now())} ${t} ${el.id || (el.textContent || el.tagName || "").trim().slice(0, 24)} y${Math.round(e.clientY ?? 0)} sheet ${p ? `${Math.round(p.getBoundingClientRect().top)} ${p.className}` : "none"}`);
        if (L.length > 12) L.shift();
      }, true);
    });
    await use(page);
    if (testInfo.status !== testInfo.expectedStatus) {
      const taps = await page.evaluate(() => (window as any).__qaTaps).catch(() => null);
      if (taps?.length) console.log(`==TAPS ${testInfo.title}\n${taps.join("\n")}`);
    }
    // Run after every test, pass or fail: these are bugs even when the journey itself completed.
    if (testInfo.status === testInfo.expectedStatus) {
      expect.soft(problems.errors, "JavaScript errors while using the app").toEqual([]);
      expect.soft(problems.serverErrors, "server 5xx answers").toEqual([]);
      expect.soft(problems.external, "requests that left the phone for a non-local address").toEqual([]);
    }
  },
});
export { expect };

let n = 0;
export const email = (tag = "u") => `qa-${tag}-${Date.now().toString(36)}-${(n++).toString(36)}${Math.random().toString(36).slice(2, 6)}@example.com`;
export const PASSWORD = "correct horse 42";

/** Signs up through the real screens and finishes setup. Returns the email used. */
export async function signUpAndSetup(page: Page, opts: { name?: string; medication?: string; weight?: string; goal?: string; reminders?: boolean; stay?: boolean; share?: boolean } = {}) {
  const address = email();
  if (!opts.stay) await page.goto("/"); // stay: the next person signs up without the app being restarted
  await UI.getStarted(page).click();
  await UI.nameField(page).fill(opts.name ?? "Maria");
  await UI.emailField(page).fill(address);
  await UI.passwordField(page).fill(PASSWORD);
  await UI.createAccount(page).click();
  await UI.medicineSelect(page).selectOption(opts.medication ?? "Zepbound");
  await UI.next(page).click();
  await UI.weightNow(page).fill(opts.weight ?? "212");
  await UI.goalWeight(page).fill(opts.goal ?? "170");
  await UI.next(page).click();
  await UI.confirmProtein(page).click();
  if (opts.reminders === false) await UI.remindersNotNow(page).click(); else await UI.remindersOn(page).click();
  await (opts.share ? UI.shareYes(page) : UI.shareNo(page)).click(); // the last step of setup: may we count how you use the app
  await expect(UI.tabToday(page)).toBeVisible();
  return address;
}

/** Closes the plan/paywall that opens right after setup, if it shows. */
export async function dismissPaywall(page: Page) {
  const later = UI.maybeLater(page);
  await later.waitFor({ state: "visible", timeout: 400 }).catch(() => {}); // next update item 7: no paywall after setup any more
  if (await later.isVisible()) await later.click();
  await expect(page.locator("#sheet")).toBeHidden();
}

/** Tests answer No thanks in setup, so usage stats are off. Tests about our counts turn them on the way a person does, and end on Today. */
export async function statsOn(page: Page) {
  await UI.tabMe(page).click(); await page.locator("#screen #ai").click();
  await page.locator("#sheet label.toggle", { has: page.locator("#share") }).click();
  await expect(page.locator("#share")).toBeChecked();
  await page.locator("#sheet [data-close]").last().click(); await expect(page.locator("#sheet")).toBeHidden();
  await UI.tabToday(page).click();
}

// Next update item 7: Pro opens after the first logged meal (never after setup). Tests about the paywall get there
// the way a person does: log a protein shake. Turns off the fixture's auto "Continue free" for this page.
export async function openPro(page: Page) {
  await page.removeLocatorHandler(page.locator("#sheet .nu-week"));
  await UI.easyLog(page, /protein shake/i).click();
  await expect(page.locator("#sheet .nu-week")).toBeVisible({ timeout: 15000 });
}

export async function login(page: Page, address: string, password = PASSWORD) {
  await page.goto("/");
  await UI.haveAccount(page).click();
  await UI.emailField(page).fill(address);
  await UI.passwordField(page).fill(password);
  await UI.logIn(page).click();
}

export const aiRequests = async () => (await fetch(`${STUB}/__ai/requests`)).json();
export async function signUpApi(tag = "api") {
  const address = email(tag);
  const r = await fetch(`${SERVER}/api/auth/signup`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: address, password: PASSWORD, name: "Api" }) });
  const j = await r.json();
  await fetch(`${SERVER}/api/consent`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${j.token}` }, body: JSON.stringify({ ai: true }) }).catch(() => {});
  return { email: address, ...j } as { email: string; token: string; userId: string };
}

/** Makes the signed-in person a Pro subscriber (stand-in RevenueCat), refreshes the server's cached access and reloads. */
export async function makePro(page: Page) {
  const token = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
  const me = await (await fetch(`${SERVER}/api/me`, { headers: { authorization: `Bearer ${token}` } })).json();
  await fetch(`${STUB}/__rc/subscribe`, { method: "POST", body: JSON.stringify({ id: me.id ?? me.userId ?? me.user?.id }) });
  const after = await (await fetch(`${SERVER}/api/me?refresh=1`, { headers: { authorization: `Bearer ${token}` } })).json();
  expect(after.access?.subscribed, "stand-in subscription took").toBe(true);
  await page.reload();
  await expect(UI.tabToday(page)).toBeVisible();
}

/** Turns a switch, checkbox or choice on or off by tapping its row, like a person does. The input itself is one hidden
 *  pixel, and `check({ force: true })` missed it while the pop-up was still moving (Dec 24, GitHub's slower computer). */
export async function flip(input: Locator, on = true) {
  if ((await input.isChecked()) !== on) await input.locator("xpath=ancestor::label[1]").click();
  await expect(input).toBeChecked({ checked: on });
}
