// Sately 6.8: Alejandro's Today header (date, then greeting, then "Today", no big gap), shot sites as six
// labelled radio buttons in the person's own left/right, and Sign in with Apple (the way back in without a password).
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const sheet = (p: Page) => p.locator("#sheet");
const localDay = () => new Date().toLocaleDateString("en-CA");
const box = async (p: Page, sel: string) => (await p.locator(sel).first().boundingBox())!;

for (const [name, size] of [["SE", { width: 375, height: 667 }], ["Pro Max", { width: 440, height: 956 }]] as const) {
  test(`Today header at ${name}: "Today · date" line, then the greeting, with no big gap`, async ({ app: page }) => {
    await page.setViewportSize(size);
    await signUpAndSetup(page, { name: "Maria" }); await dismissPaywall(page);
    const dateLine = page.locator(".sky .dayrow .date");
    await expect(dateLine).toHaveText(/^Today · \w{3}, \w{3} \d{1,2}/);
    await expect(page.locator(".sky .greet")).toContainText(/Maria/);
    const date = await box(page, ".sky .dayrow .date");
    const greet = await box(page, ".sky .greet");
    expect(date.y + date.height).toBeLessThanOrEqual(greet.y + 1);
    // His note: "that big gap between Today and Good afternoon doesn't look good".
    expect(greet.y - (date.y + date.height)).toBeLessThanOrEqual(24); // about 17 px today; the old gap was ~40
    // The date line fits on one line and isn't cut off.
    expect(await dateLine.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
    // No second, pasted-looking "Today": the title is hidden from sight but still read by VoiceOver.
    const h1 = page.locator(".sky .titlerow h1");
    await expect(h1).toHaveAttribute("aria-label", /^Today, /);
    expect((await page.locator(".sky .titlerow").boundingBox())?.height ?? 0).toBeLessThanOrEqual(1);
    // Past days keep the big day title; the arrows still work.
    await page.locator("#prev").click();
    await expect(page.locator(".sky .greet")).toHaveCount(0);
    await expect(page.locator(".sky .dayrow .date")).not.toHaveText(/^Today/);
    expect((await page.locator(".sky .titlerow h1").boundingBox())!.height).toBeGreaterThan(20);
  });
}

test("shot sites: six labelled radio buttons, own left and right, the pick is saved", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.logShot(page).click();
  const group = sheet(page).getByRole("radiogroup", { name: /injection site/i });
  const sites = group.getByRole("radio");
  await expect(sites).toHaveCount(6);
  await expect(sheet(page)).toContainText(/your own left and right/i);
  for (const s of await sites.all()) {
    await expect(s).toHaveText(/\w/); // every site has a visible name, never a bare picture
    const b = (await s.boundingBox())!;
    expect(b.height).toBeGreaterThanOrEqual(44);
  }
  await expect(group.locator('[aria-checked="true"]')).toHaveCount(1);
  const pick = sites.nth(3);
  const label = ((await pick.getAttribute("data-site")) || "").trim();
  await pick.click();
  await expect(pick).toHaveAttribute("aria-checked", "true");
  await expect(group.locator('[aria-checked="true"]')).toHaveCount(1);
  await sheet(page).getByLabel(/^dose/i).fill("5 mg");
  await UI.saveShot(page).click();
  await expect(page.locator("#screen")).toContainText(/shot logged|logged/i);
  // The shot is saved with the site the person picked.
  const token = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
  await expect.poll(async () => {
    const d = await (await fetch(`${SERVER}/api/day?day=${localDay()}`, { headers: { authorization: `Bearer ${token}` } })).json();
    return d.logs.filter((l: any) => l.kind === "shot").map((l: any) => l.label).join("|");
  }).toContain(label);
});

test.describe("Sign in with Apple", () => {
  test("the button is offered on sign up and log in; cancelling shows no error", async ({ app: page }) => {
    await page.goto("/");
    await UI.haveAccount(page).click();
    const apple = page.locator("#apple");
    await expect(apple).toBeVisible();
    await expect(apple).toHaveAccessibleName(/continue with apple/i);
    await expect(page.locator("#screen")).toContainText(/forgot your password/i);
    await apple.click();
    await page.waitForTimeout(300);
    await expect(page.locator("#err")).toHaveText("");
    expect(await page.evaluate(() => (window as any).__qa.calls.filter((c: any) => c.plugin === "SignInWithApple").length)).toBe(1);
  });

  test.describe(() => {
    test.use({ qa: { apple: "error" } });
    test("a failed Apple sign in says so in plain words and keeps the email form", async ({ app: page }) => {
      await page.goto("/");
      await UI.haveAccount(page).click();
      await page.locator("#apple").click();
      await expect(page.locator("#err")).toHaveText(/didn.t finish/i);
      await expect(UI.emailField(page)).toBeVisible();
    });
  });

  test.describe(() => {
    test.use({ qa: { apple: { identityToken: "x".repeat(40) + ".y.z" } } });
    test("a token the server can't verify is refused, nobody is signed in", async ({ app: page }) => {
      await page.goto("/");
      await UI.haveAccount(page).click();
      await page.locator("#apple").click();
      await expect(page.locator("#err")).toHaveText(/sign in with apple didn.t work/i);
      expect(await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"))).toBeNull();
    });
  });
});
