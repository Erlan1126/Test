// Row 23: change your name, email and password in You > Account. Name and "Add a password" run on the real server.
// So does one whole change of email and password; the other email and password answers are played, to reach every message.
import { test, expect, signUpAndSetup, dismissPaywall, STUB, SERVER, PASSWORD } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*" };
const P = (page: Page) => page.locator("#sheet .panel");
type Who = { email?: string; signIn?: object };
/** Plays the server half: what /me says about the ways in, and the next answer of /account/*. */
async function half(page: Page, who: Who) {
  const h = { who, next: { status: 200, json: {} } as any, sent: [] as { path: string; body: any }[] };
  await page.route(/\/api\/me(\?.*)?$/, async (r) => { if (r.request().method() !== "GET") return r.continue(); const f = await r.fetch(), b = await f.json(); if (f.ok()) Object.assign(b, h.who); await r.fulfill({ response: f, json: b }); });
  await page.route(/\/api\/account\/(email|password)(\/confirm)?$/, async (r) => {
    if (r.request().method() === "OPTIONS") return r.fulfill({ status: 204, headers: cors });
    h.sent.push({ path: new URL(r.request().url()).pathname.replace("/api", ""), body: r.request().postDataJSON() });
    const n = h.next; if (n.then) Object.assign(h.who, n.then); if (n.offline) return r.abort("internetdisconnected");
    await r.fulfill({ status: n.status ?? 200, json: n.json ?? {}, headers: cors });
  });
  return h;
}
const start = async (page: Page, who: Who) => { const address = await signUpAndSetup(page); await dismissPaywall(page); const h = await half(page, who); await page.reload(); await expect(page.locator("#meals")).toBeVisible(); await open(page); return { address, h }; };
const open = async (page: Page) => { await UI.tabMe(page).click(); await page.locator("#acct").click(); await expect(P(page).getByRole("heading", { name: "Account" })).toBeVisible(); };
const own = { signIn: { password: true, apple: false, google: false, email: true } };
const wrong = { status: 403, json: { code: "wrong_password", error: "That password is wrong." } };
const err = (page: Page) => page.locator("#c-err");
const shot = async (page: Page, n: string) => { if (!process.env.QA_SHOTS) return; await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.QA_SHOTS}/account-${n}.png` }); };

test("an older server says nothing about ways in, so the rows stay hidden", async ({ app: page }) => {
  await start(page, { signIn: undefined });
  await expect(page.locator("#c-name, #c-mail, #c-pass")).toHaveCount(0); await expect(P(page).getByRole("button", { name: "Log out" })).toBeVisible();
});

test("a new name shows at once, everywhere, and leaves the goals as the server has them", async ({ app: page }) => {
  await start(page, own); const token = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
  const me = async () => (await fetch(`${SERVER}/api/me`, { headers: { authorization: `Bearer ${token}` } })).json();
  const was = await me(); // another phone changes a goal meanwhile
  expect((await fetch(`${SERVER}/api/me`, { method: "PUT", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify({ name: was.name, medication: was.medication, proteinGoal: 133, fiberGoal: was.fiberGoal, waterGoal: was.waterGoal }) })).ok).toBe(true);
  await page.locator("#c-name").click(); await page.locator("#c-n").fill("  Mari "); await P(page).getByRole("button", { name: "Save" }).click();
  await expect(page.locator(".acct-ok")).toHaveText("Name saved"); await expect(page.locator("#c-name .val")).toHaveText("Mari"); await shot(page, "name-done");
  expect(await me()).toMatchObject({ name: "Mari", proteinGoal: 133 });
  await UI.closeSheet(page).click(); await UI.tabToday(page).click(); await expect(page.locator("#screen")).toContainText("Mari");
});

for (const platform of ["ios", "android"] as const) test.describe(platform, () => {
  test.use({ qa: { platform } as any, viewport: { width: 375, height: 667 } });
  test(`${platform}: change email with a password: every message sits under its field and nothing typed is lost`, async ({ app: page }) => {
    const { address, h } = await start(page, own); const to = `new-${address}`;
    await page.locator("#c-mail").click(); const go = page.locator("#c-go"); await shot(page, `${platform}-email`);
    await go.click(); await expect(err(page)).toHaveText("Enter a valid email.");
    await page.locator("#c-new").fill(to); await go.click(); await expect(err(page)).toHaveText("Enter your password."); expect(h.sent).toEqual([]);
    await page.locator("#c-now").fill("wrong-one"); h.next = wrong; await go.click();
    await expect(err(page)).toHaveText("That password is wrong."); await expect(page.locator("#c-now")).toHaveAttribute("aria-invalid", "true"); await expect(page.locator("#c-now + .err")).toHaveCount(1);
    await expect(err(page)).toBeInViewport({ ratio: 1 }); expect(await page.evaluate(() => localStorage.getItem("CapacitorStorage.token")), "still logged in").toBeTruthy(); await shot(page, `${platform}-wrong`);
    h.next = { status: 400, json: { code: "same_email", error: "That's already your email." } }; await go.click(); await expect(page.locator("#c-new + .err")).toHaveText("That's already your email."); await expect(page.locator("#c-now")).not.toHaveAttribute("aria-invalid", "true");
    h.next = { offline: true }; await go.click(); await expect(err(page)).toContainText("Nothing was changed"); await expect(page.locator("#c-new")).toHaveValue(to); await expect(page.locator("#c-now")).toHaveValue("wrong-one");
    h.next = {}; await go.click(); await expect(P(page)).toContainText(`If ${to} can be used`); expect(h.sent.at(-1)).toEqual({ path: "/account/email", body: { email: to, password: "wrong-one" } });
    await expect(page.locator("#c-again")).toBeDisabled(); await expect(page.locator("#c-again")).toHaveText(/Send a new code in \d+ s/);
    await go.click(); await expect(err(page)).toHaveText("Enter the 6-digit code from the email.");
    await page.locator("#c-code").fill("482913"); h.next = { status: 400, json: { code: "code_invalid", error: "That code is wrong or too old." } }; await go.click(); await expect(page.locator("#c-code + .err")).toHaveText("That code is wrong or too old."); await shot(page, `${platform}-code-wrong`);
    h.next = { then: { email: to }, json: { email: to } }; await go.click();
    await expect(page.locator(".acct-ok")).toHaveText("Email changed"); await expect(page.locator("#c-mail .sub")).toHaveText(to); await shot(page, `${platform}-email-done`);
    expect(await P(page).evaluate((p) => p.scrollWidth - p.clientWidth)).toBeLessThanOrEqual(0);
  });
});

test("the connection drops after the server changed the email: the app asks, and says it is done", async ({ app: page }) => {
  const { address, h } = await start(page, own); const to = `new-${address}`;
  await page.locator("#c-mail").click(); await page.locator("#c-new").fill(to); await page.locator("#c-now").fill("right"); await page.locator("#c-go").click(); await page.locator("#c-code").fill("482913");
  h.next = { offline: true }; await page.locator("#c-go").click(); await expect(err(page)).toContainText("No connection"); await expect(err(page)).not.toContainText("Nothing was changed");
  h.next = { offline: true, then: { email: to } }; await page.locator("#c-go").click(); await expect(page.locator(".acct-ok")).toHaveText("Email changed");
});

test("a double tap: the server calls the code used, but the email is already the new one, so it says done", async ({ app: page }) => {
  const { address, h } = await start(page, own); const to = `new-${address}`;
  await page.locator("#c-mail").click(); await page.locator("#c-new").fill(to); await page.locator("#c-now").fill("right"); await page.locator("#c-go").click(); await page.locator("#c-code").fill("482913");
  h.next = { status: 400, json: { code: "code_invalid", error: "That code didn't work." }, then: { email: to } }; await page.locator("#c-go").click(); await expect(page.locator(".acct-ok")).toHaveText("Email changed"); await expect(page.locator("#c-mail .sub")).toHaveText(to);
});

test("change password: a wrong one is said, the right one keeps this phone logged in", async ({ app: page }) => {
  const { h } = await start(page, own); const token = () => page.evaluate(() => localStorage.getItem("CapacitorStorage.token")), was = await token();
  await page.locator("#c-pass").click(); await page.locator("#c-now").fill("wrong-one"); await page.locator("#c-pw").fill("short"); await page.locator("#c-go").click(); await expect(page.locator("#c-pw + .err")).toHaveText("Password needs at least 8 characters."); expect(h.sent).toEqual([]);
  await page.locator("#c-pw").fill("new-password-1"); h.next = wrong; await page.locator("#c-go").click(); await expect(page.locator("#c-now + .err")).toHaveText("That password is wrong.");
  h.next = {}; await page.locator("#c-now").fill("right"); await page.locator("#c-go").click(); await expect(page.locator(".acct-ok")).toHaveText("Password changed");
  expect(h.sent.at(-1)).toEqual({ path: "/account/password", body: { current: "right", password: "new-password-1" } }); expect(await token()).toBe(was);
});

test("add a password with today's reset code: the phone gets its new login and stays in", async ({ app: page }) => {
  const { address } = await start(page, { signIn: { password: false, apple: true, google: false, email: true } });
  await expect(P(page)).toContainText("You sign in with Apple."); await expect(page.locator("#c-pass .val")).toHaveText("Add"); await shot(page, "apple");
  const token = () => page.evaluate(() => localStorage.getItem("CapacitorStorage.token")), was = await token();
  await page.locator("#c-pass").click(); await page.locator("#c-go").click(); await expect(page.locator("#c-code")).toBeVisible();
  const mail = async () => ((await (await fetch(`${STUB}/__mail/inbox`)).json()) as any[]).filter((m) => (m.to || []).includes(address)).pop();
  await expect.poll(mail).toBeTruthy(); const code = /\b(\d{6})\b/.exec((await mail()).text)![1];
  await page.locator("#c-code").fill(code === "111111" ? "222222" : "111111"); await page.locator("#c-pw").fill("new-password-1"); await page.locator("#c-go").click(); await expect(page.locator("#c-code + .err")).toContainText("wrong or too old");
  await page.locator("#c-code").fill(code); await page.locator("#c-go").click(); await expect(page.locator(".acct-ok")).toHaveText("Password added");
  expect(await token()).not.toBe(was); expect((await fetch(`${SERVER}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: address, password: "new-password-1" }) })).ok).toBe(true);
  await page.reload(); await expect(page.locator("#meals")).toBeVisible();
});

test.describe("Apple", () => {
  test("hidden address: a tap on Continue with Apple is the proof, and closing Apple's sheet says nothing", async ({ app: page }) => {
    const { h } = await start(page, { email: "x7k2p9@privaterelay.appleid.com", signIn: { password: false, apple: true, google: false, email: true } });
    await expect(page.locator("#c-mail .sub")).toHaveText("Hidden by Apple"); await expect(P(page)).not.toContainText("passes our emails"); await shot(page, "apple-hidden");
    await page.locator("#c-mail").click(); await expect(page.locator("#c-now, #c-go")).toHaveCount(0); await page.locator("#c-new").fill("real@example.com"); await shot(page, "apple-email");
    await page.locator("#c-via").click(); await expect(page.locator("#c-via")).toBeEnabled(); await expect(err(page)).toHaveText(""); expect(h.sent).toEqual([]);
  });
  test.describe(() => {
    test.use({ qa: { apple: { identityToken: "qa-token" } } as any });
    test("Apple's answer goes with the new address, and never a password", async ({ app: page }) => {
      const { h } = await start(page, { signIn: { password: false, apple: true, google: false, email: true } });
      await page.locator("#c-mail").click(); await page.locator("#c-new").fill("real@example.com"); h.next = { status: 403, json: { code: "wrong_sign_in", error: "That's a different Apple account." } };
      await page.locator("#c-via").click(); await expect(err(page)).toHaveText("That's a different Apple account."); await expect(page.locator("#c-via")).toHaveText("Continue with Apple");
      h.next = {}; await page.locator("#c-via").click(); await expect(page.locator("#c-code")).toBeVisible();
      expect(h.sent.at(-1)!.body).toEqual({ email: "real@example.com", apple: { identityToken: "qa-token", nonce: expect.stringMatching(/^[0-9a-f]{32}$/) } });
    });
  });
  test("no address at all: Email says Add and there is no password row", async ({ app: page }) => {
    await start(page, { email: "001.abc@apple.sately.invalid", signIn: { password: false, apple: true, google: false, email: false } });
    await expect(page.locator("#c-mail .val")).toHaveText("Add"); await expect(page.locator("#c-pass")).toHaveCount(0); await expect(P(page)).not.toContainText("invalid");
    await page.locator("#c-mail").click(); await expect(P(page)).toContainText("Apple didn't share an address with us.");
  });
  test("an older account the server can't tell about gets both ways", async ({ app: page }) => {
    await start(page, { signIn: { password: null, apple: true, google: false, email: true } });
    await page.locator("#c-mail").click(); await expect(page.locator("#c-now")).toBeVisible(); await expect(page.locator("#c-via")).toHaveText("Continue with Apple"); await shot(page, "apple-both");
  });
  test.describe(() => {
    test.use({ qa: { platform: "android" } as any });
    test("on Android there is no Apple sheet: it says to add a password first", async ({ app: page }) => {
      await start(page, { signIn: { password: false, apple: true, google: false, email: true } });
      await page.locator("#c-mail").click(); await expect(P(page)).toContainText("Add a password first."); await expect(page.locator("#c-via")).toHaveCount(0);
    });
  });
});

test("on the real server: change the email, then the password, and log in with both", async ({ app: page }) => {
  const address = await signUpAndSetup(page); await dismissPaywall(page); const to = `new-${address}`;
  const token = () => page.evaluate(() => localStorage.getItem("CapacitorStorage.token")), was = await token(); expect(was).toBeTruthy();
  const login = async (email: string, password: string) => (await fetch(`${SERVER}/api/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) })).status;
  await open(page); await page.locator("#c-mail").click(); await page.locator("#c-new").fill(to); await page.locator("#c-now").fill("not-my-password"); await page.locator("#c-go").click();
  await expect(page.locator("#c-now + .err")).toHaveText("That password is wrong.");
  await page.locator("#c-now").fill(PASSWORD); await page.locator("#c-go").click(); await expect(page.locator("#c-code")).toBeVisible();
  const code = async () => ((await (await fetch(`${STUB}/__mail/inbox`)).json()) as any[]).filter((m) => (m.to || []).includes(to)).map((m) => /^(\d{6}) is your/.exec(m.subject)?.[1]).filter(Boolean).pop();
  await expect.poll(code).toBeTruthy(); await page.locator("#c-code").fill((await code())!); await page.locator("#c-go").click();
  await expect(page.locator(".acct-ok")).toHaveText("Email changed"); await expect(page.locator("#c-mail .sub")).toHaveText(to); expect(await token()).toBe(was);
  await page.locator("#c-pass").click(); await page.locator("#c-now").fill(PASSWORD); await page.locator("#c-pw").fill("new-password-1"); await page.locator("#c-go").click();
  await expect(page.locator(".acct-ok")).toHaveText("Password changed"); expect(await token()).toBe(was);
  expect(await login(to, "new-password-1")).toBe(200); expect(await login(to, PASSWORD)).toBe(401); expect(await login(address, "new-password-1")).toBe(401);
  await page.reload(); await expect(page.locator("#meals")).toBeVisible();
});

test.describe("keyboard up on the smallest iPhone", () => {
  test.use({ viewport: { width: 375, height: 667 } });
  test("the button and the red message stay above the keyboard on every step", async ({ app: page }) => {
    const { address, h } = await start(page, own); const KB = 260, bad: string[] = [];
    const see = async (step: string, field: string) => {
      await page.locator(field).focus(); await page.evaluate((k) => (window as any).__qa.keyboardShow(k), KB); await page.waitForTimeout(700);
      const m = await page.evaluate((k) => { const p = document.querySelector("#sheet .panel")!, end = innerHeight - k, b = p.querySelector("#c-go")!.getBoundingClientRect(), e = p.querySelector("#c-err") as HTMLElement, r = e.getBoundingClientRect(), f = document.activeElement!.getBoundingClientRect(), x = p.querySelector("[data-close]")!.getBoundingClientRect();
        return { button: b.bottom <= end + 1, message: !e.textContent || (r.bottom <= end + 1 && r.top >= x.top), field: f.top >= 0 && f.bottom <= end + 1 }; }, KB);
      if (!m.button || !m.message || !m.field) bad.push(`${step} ${JSON.stringify(m)}`); if (process.env.QA_SHOTS) await page.screenshot({ path: `${process.env.QA_SHOTS}/kb-${step}.png` }); };
    const go = async () => { await page.locator("#c-go").click(); await page.waitForTimeout(300); };
    const back = async () => { await page.evaluate(() => (window as any).__qa.keyboardHide()); await UI.closeSheet(page).click(); await page.waitForTimeout(500); await page.locator("#acct").click(); };
    await page.locator("#c-name").click(); await see("name", "#c-n"); await back();
    await page.locator("#c-mail").click(); await see("email", "#c-new"); await page.locator("#c-new").fill(`new-${address}`); await page.locator("#c-now").fill("wrong-one"); h.next = wrong; await go(); await see("email-wrong", "#c-now");
    h.next = { status: 400, json: { code: "same_email", error: "That's already your email." } }; await go(); await see("email-same", "#c-new"); h.next = { offline: true }; await go(); await see("email-offline", "#c-now");
    h.next = {}; await go(); await see("code", "#c-code"); await page.locator("#c-code").fill("482913"); h.next = { status: 400, json: { code: "code_invalid", error: "That code didn't work. Check the newest email, or ask for a new code." } }; await go(); await see("code-wrong", "#c-code"); await back();
    await page.locator("#c-pass").click(); await see("password", "#c-pw"); await page.locator("#c-now").fill("wrong-one"); await page.locator("#c-pw").fill("new-password-1"); h.next = wrong; await go(); await see("password-wrong", "#c-now");
    h.next = { offline: true }; await go(); await see("password-offline", "#c-pw");
    expect(bad).toEqual([]);
  });
});

// QA, dd451d2: at very large text "Password" and "Change" ran into each other, "Change" was cut, and the email had 97 px.
for (const px of [28, 40, 53]) for (const scheme of ["light", "dark"] as const)
  test(`Account rows at ${px} px text, ${scheme}: nothing overlaps or is cut, and the email keeps the row`, async ({ app: page }) => {
    await page.setViewportSize({ width: 375, height: 812 }); await page.emulateMedia({ colorScheme: scheme });
    await start(page, own);
    await page.evaluate((n) => { const st = document.createElement("style"); st.textContent = `html{font-size:${n}px !important}`; document.head.appendChild(st); dispatchEvent(new Event("resize")); }, px);
    await page.waitForTimeout(400);
    const bad = await page.evaluate(() => {
      const out: string[] = [];
      for (const row of document.querySelectorAll<HTMLElement>("#sheet .acct-you>button")) {
        const box = (e: Element) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
        const title = row.querySelector(".grow1")!, val = row.querySelector<HTMLElement>(".val"), a = box(title), all = row.getBoundingClientRect();
        if (a.right > all.right + 1) out.push(`${row.id}: title leaves the row`);
        if (!val) continue; const b = box(val);
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) out.push(`${row.id}: title and value overlap`);
        if (val.scrollWidth > val.clientWidth + 1 || b.right > all.right + 1) out.push(`${row.id}: value is cut`);
        if (row.id === "c-mail" && row.querySelector(".sub")!.getBoundingClientRect().width < all.width * .5) out.push("c-mail: the email has less than half the row");
      }
      return out;
    });
    expect(bad).toEqual([]);
    await shot(page, `big-${px}-${scheme}`);
  });
