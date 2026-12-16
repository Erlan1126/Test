// His 1.1.0 phone review (Dec 16): buttons felt glitchy, the Coach box "glitched out", the barcode sheet waited.
// Fixes (Coding, after the team cross-review): press timing, the Coach chat redrawn in place, barcode closes on the tap.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const pressState = (page: Page, sel: string, steps: { down?: boolean; up?: boolean; wait: number }[]) =>
  page.evaluate(async ({ sel, steps }) => {
    const b = document.querySelector(sel) as HTMLElement; const r = b.getBoundingClientRect();
    const at = { clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, bubbles: true, pointerId: 1, isPrimary: true };
    const out: boolean[] = [];
    for (const s of steps) {
      if (s.down) b.dispatchEvent(new PointerEvent("pointerdown", at));
      if (s.up) b.dispatchEvent(new PointerEvent("pointerup", at));
      await new Promise((ok) => setTimeout(ok, s.wait));
      out.push(b.classList.contains("is-pressed"));
    }
    return out;
  }, { sel, steps });

test("press timing: the tab bar shows the press at once, content waits 60 ms, a quick tap still flashes", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.waitForTimeout(600);
  // Tab bar never scrolls: pressed in the same frame.
  expect(await pressState(page, '#tabs [data-tab="progress"]', [{ down: true, wait: 0 }, { up: true, wait: 0 }])).toEqual([true, false]);
  const row = await page.evaluate(() => {
    const b = [...document.querySelectorAll("#screen button")].find((x) => !x.closest("#tabs, #fab-log, .sheet-bar, .actions, .composer, [data-close]") && (x as HTMLElement).offsetParent && !(x as HTMLButtonElement).disabled) as HTMLElement;
    b.setAttribute("data-qa-row", "1"); return !!b;
  });
  expect(row, "a button inside the scrolling Today screen").toBe(true);
  // Held: nothing for the first frames (a scroll never flashes a row), pressed by 60 ms.
  expect(await pressState(page, "[data-qa-row]", [{ down: true, wait: 20 }, { wait: 80 }, { up: true, wait: 0 }])).toEqual([false, true, false]);
  // Lifted at 20 ms: the press still shows, then clears about 100 ms later.
  expect(await pressState(page, "[data-qa-row]", [{ down: true, wait: 20 }, { up: true, wait: 30 }, { wait: 150 }])).toEqual([false, true, false]);
  // A finger that moves 8 pt or more is a scroll: no press at all.
  const moved = await page.evaluate(async () => {
    const b = document.querySelector("[data-qa-row]") as HTMLElement; const r = b.getBoundingClientRect();
    const x = r.x + r.width / 2, y = r.y + r.height / 2;
    b.dispatchEvent(new PointerEvent("pointerdown", { clientX: x, clientY: y, bubbles: true }));
    await new Promise((ok) => setTimeout(ok, 20));
    document.dispatchEvent(new PointerEvent("pointermove", { clientX: x, clientY: y - 14, bubbles: true }));
    await new Promise((ok) => setTimeout(ok, 90));
    return b.classList.contains("is-pressed");
  });
  expect(moved).toBe(false);
});

test("the Coach box is never rebuilt: a reply keeps its focus and what you typed while it answered", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.route("**/api/coach", async (r) => {
    if (r.request().method() !== "POST") return r.continue();
    await new Promise((ok) => setTimeout(ok, 900));
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ reply: "Sounds good. Aim for about 30 g protein." }) });
  });
  await page.locator('#tabs [data-tab="coach"]').click();
  await page.locator("#cmsg").fill("What should I eat for lunch?");
  await page.locator("#cmsg").press("Enter");
  const yes = page.locator("#aiyes");
  if (await yes.isVisible({ timeout: 2000 }).catch(() => false)) await yes.click();
  await expect(page.locator(".chat .bubble").last()).toContainText("30 g protein", { timeout: 10_000 });
  // From here on the chat is compact: mark the composer and send again.
  await page.evaluate(() => { (window as any).__cmp = document.querySelector("#cmp"); });
  await page.locator("#cmsg").fill("And for dinner?");
  await page.locator("#cmsg").press("Enter");
  await expect(page.locator(".chat .typing")).toBeVisible();
  await expect(page.locator("#cmsg")).toHaveValue("");
  await page.locator("#cmsg").pressSequentially("thanks");
  await expect(page.locator(".chat .typing")).toHaveCount(0, { timeout: 10_000 });
  expect(await page.evaluate(() => (window as any).__cmp === document.querySelector("#cmp") && (window as any).__cmp.isConnected), "same composer").toBe(true);
  expect(await page.evaluate(() => document.activeElement?.id)).toBe("cmsg");
  await expect(page.locator("#cmsg")).toHaveValue("thanks");
  await expect(page.locator(".chat .bubble.ai").last()).toContainText("30 g protein");
});

test("barcode: Log it closes the sheet on the tap and the meal shows while the server takes 3 s", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.addMeal(page).click(); await UI.scanBarcode(page).click();
  await expect(UI.sheet(page)).toContainText(/protein shake/i);
  await page.route("**/api/meals", async (r) => { if (r.request().method() === "POST") await new Promise((ok) => setTimeout(ok, 3000)); return r.continue(); });
  const t0 = Date.now();
  await UI.logIt(page).click();
  await expect(page.locator("#sheet")).toBeHidden({ timeout: 700 });
  await expect(UI.mealsList(page)).toContainText(/protein shake/i, { timeout: 700 });
  expect(Date.now() - t0).toBeLessThan(1200);
  await expect(UI.mealsList(page)).toContainText("30 g protein");
  await page.unroute("**/api/meals");
});

test("Coach typing on the phone: the native keyboard hides the tab bar, the box sits just above it, and the dark Done bar is off", async ({ app: page }) => {
  // His find on build 2612162129: in the app the tab bar stayed above the keyboard with a black line over the box.
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.locator('#tabs [data-tab="coach"]').click();
  await page.locator("#cmsg").focus();
  expect(await page.evaluate(() => (window as any).__qa.calls.some((c: any) => c.plugin === "Keyboard" && c.method === "setAccessoryBarVisible" && c.args?.isVisible === false))).toBe(true);
  await expect(page.locator("#tabs")).toBeVisible(); // focus alone moves nothing
  await page.evaluate(() => (window as any).__qa.keyboardShow(336));
  await expect(page.locator("html")).toHaveClass(/kb-coach/);
  await expect(page.locator("#tabs")).toBeHidden();
  const gap = await page.evaluate(() => window.innerHeight - 336 - (document.querySelector("#cmp") as HTMLElement).getBoundingClientRect().bottom);
  expect(Math.round(gap), "composer 8 px above the keyboard").toBe(8);
  await page.evaluate(() => (window as any).__qa.keyboardHide());
  await expect(page.locator("html")).not.toHaveClass(/kb-coach/);
  await expect(page.locator("#tabs")).toBeVisible();
});

// QA simulator run 49919839240: with resize "none" the weigh-in Save sat under the keypad. Every field now gets
// html[data-kb] + --kb-h from the native keyboard, and the sheet sits above it.
test("any field with the phone keyboard up: the sheet and its Save sit above the keyboard, and the height is in the DOM", async ({ app: page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.tabProgress(page).click();
  await page.locator("#weigh").click();
  const field = page.locator("#sheet input").first();
  await field.focus();
  await page.evaluate(() => (window as any).__qa.keyboardShow(336));
  await expect(page.locator("html")).toHaveAttribute("data-kb", "");
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--kb-h").trim())).toBe("336px");
  await page.waitForTimeout(400);
  const save = page.locator("#sheet .actions button").first();
  await save.scrollIntoViewIfNeeded();
  const room = await page.evaluate(() => window.innerHeight - 336);
  const b = await save.boundingBox();
  expect(b && b.y + b.height <= room, `Save bottom ${b && b.y + b.height} above the keyboard top ${room}`).toBe(true);
  const fb = await field.boundingBox();
  expect(fb && fb.y + fb.height <= room, "the field stays above the keyboard").toBe(true);
  await page.evaluate(() => (window as any).__qa.keyboardHide());
  await expect(page.locator("html")).not.toHaveAttribute("data-kb", "");
});
