// His simulator notes (Dec 19): "the waves move while I scroll down... they should just stay on the background. The only
// thing that should move are the squares", and the Coach message box sat on top of the suggestions with the keyboard up.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import type { Page } from "@playwright/test";

const tops = (page: Page) => page.evaluate(() => Object.fromEntries(["#scene-sea", "#scene-sky", "#scene-band"].map((s) => {
  const el = document.querySelector(s) as HTMLElement | null;
  return [s, el ? { top: Math.round(el.getBoundingClientRect().top), pos: getComputedStyle(el).position, pe: getComputedStyle(el).pointerEvents } : null];
})));

test("Today: the sky and sea stay fixed to the screen while the cards scroll", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await expect(page.locator("#scene-sea")).toBeAttached();
  const before = await tops(page);
  const card = page.locator("#screen .card").first();
  const cardTop = (await card.boundingBox())!.y;
  await page.evaluate(() => window.scrollTo(0, 400));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
  const moved = await page.evaluate(() => window.scrollY);
  const after = await tops(page);
  for (const [sel, a] of Object.entries(after)) {
    if (!a) continue;
    expect(a.pos, sel).toBe("fixed");
    expect(a.top, sel).toBe(before[sel]!.top);
  }
  expect(after["#scene-sea"]).not.toBeNull();
  expect(after["#scene-sea"]!.pe).toBe("none");
  expect(Math.round((await card.boundingBox())!.y)).toBe(Math.round(cardTop - moved)); // the cards do move
  await expect(page.locator("html")).toHaveClass(/scrolled/);
  await page.evaluate(() => window.scrollTo(0, 0));
  await expect(page.locator("html")).not.toHaveClass(/scrolled/);
});

test("Coach, keyboard up: nothing sits under the message box, and with text typed no suggestion shows", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.locator('#tabs [data-tab="coach"]').click();
  await expect(page.locator("[data-suggest]").first()).toBeVisible();
  await page.locator("#cmsg").focus();
  await page.evaluate(() => (window as any).__qa.keyboardShow(336));
  await expect(page.locator("html")).toHaveClass(/kb-coach/);
  const overlap = () => page.evaluate(() => {
    const box = document.querySelector(".composer")!.getBoundingClientRect();
    return [...document.querySelectorAll("[data-suggest]")].filter((b) => { const r = b.getBoundingClientRect(); return r.height > 0 && r.bottom > box.top + 1 && r.top < box.bottom; }).length;
  });
  expect(await overlap()).toBe(0);
  await page.locator("#cmsg").fill("What should I eat before my shot tomorrow? ".repeat(4));
  await expect(page.locator("[data-suggest]:visible")).toHaveCount(0);
  await page.locator("#cmsg").fill("");
  await expect(page.locator("[data-suggest]").first()).toBeVisible();
  expect(await overlap()).toBe(0);
  const caret = await page.evaluate(() => getComputedStyle(document.querySelector("#cmsg")!).caretColor);
  expect(caret).not.toBe("auto");
});
