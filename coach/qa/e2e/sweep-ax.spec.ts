// 1.0.1 (QA review #1/#2, Design big-text CSS 7d1792e): the largest iPhone text sizes on the smallest phone.
// iOS Accessibility sizes AX3/AX4/AX5 give about 40/47/53 px body text. Nothing may leave the screen, nothing
// may overlap, and the small labels on You must grow with the text (the auditor saw them stay small).
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";
import { layoutIssues } from "./audit";
import type { Page } from "@playwright/test";

const offscreen = (page: Page) => page.evaluate(() => {
  const out: string[] = [];
  const root = document.getElementById("sheet")?.hidden === false ? document.getElementById("sheet")! : document.getElementById("screen")!;
  root.querySelectorAll<HTMLElement>("*").forEach((e) => {
    const b = e.getBoundingClientRect();
    if (!b.width || !b.height || e.closest("#tabs")) return;
    const st = getComputedStyle(e); if (st.visibility === "hidden" || st.display === "none") return;
    // Clipped by a scrolling row (chips that scroll sideways on purpose) is fine.
    for (let p = e.parentElement; p && p !== root; p = p.parentElement) { const o = getComputedStyle(p).overflowX; if (o === "auto" || o === "scroll" || o === "hidden") return; }
    if (b.right > innerWidth + 1 || b.left < -1) {
      const par = e.parentElement!.getBoundingClientRect();
      if (!(par.right > innerWidth + 1 || par.left < -1)) out.push(`${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}.${String(e.className).trim().split(/\s+/)[0]} "${(e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 24)}" ${Math.round(b.right - innerWidth)}px`);
    }
  });
  return out;
});
// A one-word title split over two lines ("Progres / s") reads as broken.
const splitWords = (page: Page) => page.evaluate(() => [...document.querySelectorAll<HTMLElement>("#screen h1, #screen h2, #sheet h1, #sheet h2")]
  .filter((e) => { const t = (e.textContent || "").trim(); if (!t || /\s/.test(t) || !e.offsetParent) return false;
    const r = document.createRange(); r.selectNodeContents(e); return new Set([...r.getClientRects()].map((x) => Math.round(x.top))).size > 1; })
  .map((e) => `word split over lines: "${e.textContent!.trim()}"`));
const settle = (p: Page) => p.waitForTimeout(450);
async function bigText(page: Page, px: number) {
  await page.addStyleTag({ content: `html{font-size:${px}px !important}` });
  await page.evaluate(() => dispatchEvent(new Event("resize")));
  await expect(page.locator("html")).toHaveAttribute("data-big-type", "");
}

for (const px of [40, 47, 53]) {
  test(`AX text ${px} px at 375: nothing off screen or overlapping on any tab or main sheet`, async ({ app: page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 375, height: 667 });
    await signUpAndSetup(page); await dismissPaywall(page);
    await UI.addWater(page).click();
    await bigText(page, px);
    const found: Record<string, string[]> = {};
    const look = async (label: string) => {
      await settle(page);
      const r = [...(await offscreen(page)), ...(await splitWords(page)), ...(await layoutIssues(page)).filter((i) => !["tap-target", "squeezed-text"].includes(i.rule)).map((i) => `${i.rule}: ${i.detail}`)];
      if (r.length) found[label] = r.slice(0, 8);
    };
    await look("today");
    await UI.addMeal(page).click(); await look("log-meal"); await UI.closeSheet(page).click();
    await UI.logShot(page).click(); await look("log-shot"); await UI.closeSheet(page).click();
    await page.locator('[data-tab="coach"]').first().click(); await look("coach");
    await UI.tabProgress(page).click(); await look("progress");
    await UI.tabMe(page).click(); await look("you");
    expect(found, `AX ${px} px`).toEqual({});
  });
}

test("AX5 (53 px): the small labels on You grow with the text", async ({ app: page }) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.tabMe(page).click();
  const sizes = () => page.evaluate(() => {
    const out: Record<string, number> = {};
    for (const want of ["protein a day", "goal weight"]) {
      const el = [...document.querySelectorAll<HTMLElement>("#screen *")].find((e) => e.children.length === 0 && (e.textContent || "").trim().toLowerCase() === want);
      if (el) out[want] = parseFloat(getComputedStyle(el).fontSize);
    }
    const chip = document.querySelector<HTMLElement>("#screen .chip, #screen .pill");
    if (chip) out.chip = parseFloat(getComputedStyle(chip).fontSize);
    return out;
  });
  const before = await sizes();
  expect(Object.keys(before), "labels found on You").toEqual(expect.arrayContaining(["protein a day", "goal weight"]));
  await bigText(page, 53); await settle(page);
  const after = await sizes();
  for (const k of Object.keys(before)) expect(after[k] / before[k], `${k}: ${before[k]} -> ${after[k]} px`).toBeGreaterThanOrEqual(1.6);
});
