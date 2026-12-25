// First Android emulator pass (Pixel 9, Android 16, Dec 20 2026: FINDINGS-android-2026-12-20.md) and its re-check:
// what can be held in the browser harness is held here. The keyboard and the real status bar are checked on the
// emulator itself (coach/qa/android/emulator-check.mjs).
import { test, expect, signUpAndSetup, dismissPaywall, openPro } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";
const sheet = (p: Page) => p.locator("#sheet");

const back = (page: Page) => page.evaluate(() => (window as any).__qa.back());

test.describe("Android emulator findings", () => {
  test.use({ qa: { platform: "android" } });

  test("Back during setup goes to the step before, it does not leave the app (finding 3)", async ({ app: page }) => {
    await page.goto("/");
    await UI.getStarted(page).click();
    await UI.nameField(page).fill("Robin");
    await UI.emailField(page).fill(`qa-and-${Date.now().toString(36)}@example.com`);
    await UI.passwordField(page).fill("correct horse 42");
    await UI.createAccount(page).click();
    await UI.medicineSelect(page).selectOption("Zepbound");
    await UI.next(page).click();
    await expect(UI.weightNow(page)).toBeVisible();
    await back(page);
    await expect(UI.medicineSelect(page)).toBeVisible();
    const left = await page.evaluate(() => (window as any).__qa.calls.filter((c: any) => c.method === "exitApp" || c.method === "minimizeApp").length);
    expect(left).toBe(0);
  });

  test("reminders are scheduled without the exact-alarm flag, so Android never opens its alarm settings (finding 2)", async ({ app: page }) => {
    await signUpAndSetup(page);
    const sent = await page.evaluate(() => (window as any).__qa.calls.filter((c: any) => c.plugin === "LocalNotifications" && c.method === "schedule").flatMap((c: any) => c.args?.notifications || []));
    expect(sent.length).toBeGreaterThan(0);
    for (const n of sent) expect(n.isExactNotification).toBe(false);
  });

  test("no iPhone strip under the clock, and the sky meets the water without a hard line (finding 5, re-check r8)", async ({ app: page }) => {
    await signUpAndSetup(page);
    await page.locator('#tabs [data-tab="coach"]').click();
    await expect(page.locator("#scene-band")).toBeVisible();
    const look = await page.evaluate(() => ({
      android: document.documentElement.classList.contains("android"),
      strip: getComputedStyle(document.body, "::before").height,
      skyEnd: getComputedStyle(document.querySelector("#scene-band .b-s3")!).stopColor,
      seaTop: getComputedStyle(document.querySelector("#scene-band .b-e0")!).stopColor,
      // re-check 2: the WebView left stale patches under blurred glass, so Android blurs nothing
      // re-check 3: the stale copies came from color-mix()/gradient fills; Android paints plain rgba() only
      colorFn: [...document.querySelectorAll("#screen *")].filter((e) => !(e instanceof SVGElement) && getComputedStyle(e).backgroundColor.startsWith("color(")).length,
      gradients: [...document.querySelectorAll("#screen :is(.card,.y-card,.pro-strip,.you-hero,.suggest button,section)")].filter((e) => !(e instanceof SVGElement) && getComputedStyle(e).backgroundImage !== "none").length,
      blurred: [...document.querySelectorAll("*")].filter((e) => { const f = getComputedStyle(e).backdropFilter; return f && f !== "none"; }).length,
    }));
    expect(look.android).toBe(true);
    expect(look.strip, "no space under the clock, so no strip (with space, it is painted: sately6-android.spec.ts, L78)").toBe("0px");
    expect(look.skyEnd).toBe(look.seaTop);
    expect(look.blurred).toBe(0);
    expect(look.colorFn).toBe(0);
    expect(look.gradients).toBe(0);
    // re-check 4/5: Progress (its top weight card had kept a sheen) and every glass fill solid
    await page.locator('#tabs [data-tab="progress"]').click();
    await expect(page.locator("#scene-band")).toBeVisible();
    await page.waitForTimeout(300);
    const prog = await page.evaluate(() => {
      const els = [...document.querySelectorAll("#screen *")].filter((e) => !(e instanceof SVGElement) && !e.closest(".presence, svg, #screen > .foot-note")); // the footer eases in over 28px (L78), checked below
      const alpha = (v: string) => { const m = /rgba?\(([^)]+)\)/.exec(v); const p = m ? m[1].split(",") : []; return p.length === 4 ? +p[3] : 1; };
      return {
        gradients: els.filter((e) => getComputedStyle(e).backgroundImage.includes("gradient")).map((e) => e.className),
        seeThrough: els.filter((e) => { const a = alpha(getComputedStyle(e).backgroundColor); return a >= 0.4 && a < 1; }).map((e) => e.className),
      };
    });
    expect(prog.gradients).toEqual([]);
    expect(prog.seeThrough).toEqual([]);
  });

  test("camera denied on Scan a barcode goes straight to Goodserving's own Type the barcode sheet, the scanner never opens (finding 8)", async ({ app: page }) => {
    await page.addInitScript(() => { (window as any).__qa.camera = "denied"; });
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.addMeal(page).click(); await UI.scanBarcode(page).click();
    await page.locator("#why-go").click(); // our reason first, once (Google, Dec 24)
    await expect(sheet(page).getByRole("heading")).toHaveText(/type the barcode/i);
    await expect(sheet(page)).toContainText(/can't use your camera/i);
    const scans = await page.evaluate(() => (window as any).__qa.calls.filter((c: any) => c.method === "scanBarcode").length);
    expect(scans, "the scanner (and its stock dialog) never opened").toBe(0);
  });

  test("Progress footer is a solid water-colored block edge to edge, so the WebView has no see-through gap to leave copies in (L71)", async ({ app: page }) => {
    await signUpAndSetup(page);
    await page.locator('#tabs [data-tab="progress"]').click();
    const foot = await page.evaluate(() => {
      const note = document.querySelector("#screen > .foot-note") as HTMLElement, mark = document.querySelector("#screen > .tab-foot:last-child") as HTMLElement;
      const bg = getComputedStyle(document.querySelector("#screen")!).getPropertyValue("--foot-sea").trim(); // the water, not --bg (L78)
      const probe = document.createElement("i"); probe.style.color = bg; document.body.append(probe); const want = getComputedStyle(probe).color; probe.remove();
      const prev = note.previousElementSibling as HTMLElement, screen = document.querySelector("#screen") as HTMLElement;
      return { note: getComputedStyle(note).backgroundImage, mark: getComputedStyle(mark).backgroundColor, want,
        gap: note.getBoundingClientRect().top - prev.getBoundingClientRect().bottom,
        left: mark.getBoundingClientRect().left, right: mark.getBoundingClientRect().right, width: screen.getBoundingClientRect().width, screenLeft: screen.getBoundingClientRect().left,
        under: screen.getBoundingClientRect().bottom - mark.getBoundingClientRect().bottom };
    });
    expect(foot.note, "the note is water too, after a 28px ease in at its top").toBe(`linear-gradient(rgba(0, 0, 0, 0), ${foot.want} 28px)`);
    const rgb = (v: string) => { const n = v.match(/[\d.]+/g)!.map(Number).slice(0, 3); return v.startsWith("color(") ? n.map((x) => Math.round(x * 255)) : n; }; // app.js turns color-mix fills into plain rgb
    expect(rgb(foot.mark)).toEqual(rgb(foot.want));
    expect(Math.abs(foot.gap), "no gap between the last card and the note").toBeLessThan(1);
    expect(Math.abs(foot.left - foot.screenLeft)).toBeLessThan(1);
    expect(Math.abs(foot.right - (foot.screenLeft + foot.width))).toBeLessThan(1);
    expect(Math.abs(foot.under), "the solid block reaches the bottom of the page, under the tab bar").toBeLessThan(1);
  });

  test("Back keeps what was typed: setup weights and the edited goal, and the sign-up name and email (Codex review, PR 145)", async ({ app: page }) => {
    await page.goto("/");
    await UI.getStarted(page).click();
    await UI.nameField(page).fill("Robin");
    await UI.emailField(page).fill("robin-back@example.com");
    await back(page);
    await UI.getStarted(page).click();
    await expect(UI.nameField(page)).toHaveValue("Robin");
    await expect(UI.emailField(page)).toHaveValue("robin-back@example.com");
    await expect(UI.passwordField(page)).toHaveValue("");
    await UI.emailField(page).fill(`qa-back-${Date.now().toString(36)}@example.com`);
    await UI.passwordField(page).fill("correct horse 42");
    await UI.createAccount(page).click();
    await UI.medicineSelect(page).selectOption("Zepbound");
    await UI.next(page).click();
    await UI.weightNow(page).fill("212");
    await page.locator("#goalWeight").fill("170");
    await back(page);
    await UI.next(page).click();
    await expect(UI.weightNow(page)).toHaveValue("212");
    await expect(page.locator("#goalWeight")).toHaveValue("170");
    await UI.next(page).click();
    await page.locator("#proteinGoal").fill("130");
    await back(page);
    await UI.next(page).click();
    await expect(page.locator("#proteinGoal"), "an edited goal survives Back when the goal weight is unchanged").toHaveValue("130");
  });

  test("the protein goal headline follows the number typed, and says it is your own number (re-check 5)", async ({ app: page }) => {
    await page.goto("/");
    await UI.getStarted(page).click();
    await UI.nameField(page).fill("Robin");
    await UI.emailField(page).fill(`qa-pg-${Date.now().toString(36)}@example.com`);
    await UI.passwordField(page).fill("correct horse 42");
    await UI.createAccount(page).click();
    await UI.medicineSelect(page).selectOption("Zepbound");
    await UI.next(page).click();
    await UI.weightNow(page).fill("212");
    await page.locator("#goalWeight").fill("170");
    await UI.next(page).click();
    const num = page.locator(".card.result .num");
    const sug = (await page.locator("#proteinGoal").inputValue());
    await expect(num).toContainText(sug);
    await page.locator("#proteinGoal").fill("140");
    await expect(num).toContainText("140");
    await expect(page.locator(".card.result")).toContainText(/your own number/i);
    await page.locator("#proteinGoal").fill(sug);
    await expect(page.locator(".card.result")).toContainText(/1\.4 g per kg/);
  });

  test("Google Play paywall: the yearly trial comes from the product's free phase, since Google never answers the eligibility check", async ({ app: page }) => {
    await signUpAndSetup(page);
    await openPro(page);
    await expect(UI.planYearly(page)).toHaveAttribute("aria-checked", "true");
    await expect(UI.sheet(page)).toContainText(/7 days free|free trial/i);
    const asked = await page.evaluate(() => (window as any).__qa.calls.filter((c: any) => c.method === "checkTrialOrIntroductoryPriceEligibility").length);
    expect(asked, "Android doesn't ask Google's unanswerable eligibility check").toBe(0);
  });
});

test.describe("Google Play paywall, trial already used", () => {
  test.use({ qa: { platform: "android", introEligible: false } });
  test("no free phase on the product means no trial is promised", async ({ app: page }) => {
    await signUpAndSetup(page);
    await openPro(page);
    await expect(UI.buy(page)).toHaveText(/^Subscribe for \$79\.99 a year$/);
    await expect(UI.sheet(page)).not.toContainText(/7 days free|free trial|start your free trial/i);
  });
});
