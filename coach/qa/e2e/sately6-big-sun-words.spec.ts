// Design: the sun or moon never touches a word or a button on Log in, sign-up and the setup steps, at any text size and phone width,
// also when the text size changes while the screen is open (iOS Settings, then back to the app).
import { test, expect, email, PASSWORD } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";
const GAP = 8; // px between the disc and the nearest word or button
const near = (page: Page) => page.evaluate(() => {
  const d = document.querySelector("#scene-band .bsun circle, #scene-band .mo"); if (!d) return { hidden: true, gap: 999, by: "", sun: "" };
  const s = d.getBoundingClientRect(), r = s.width / 2, x = s.left + r, y = s.top + r; let gap = 999, by = "";
  const see = (b: DOMRect, t: string) => { if (b.width < 2 || b.height < 2) return; const g = Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom)) - r; if (g < gap) { gap = Math.round(g); by = t.slice(0, 24); } };
  const w = document.createTreeWalker(document.querySelector("#screen")!, NodeFilter.SHOW_TEXT), g = document.createRange();
  for (let n = w.nextNode(); n; n = w.nextNode()) { const e = n.parentElement!; if (!n.textContent!.trim() || !e.checkVisibility() || e.closest("select")) continue; g.selectNodeContents(n); for (const l of g.getClientRects()) see(l, n.textContent!.trim()); }
  document.querySelectorAll("#screen button, #screen input, #screen select").forEach((e) => see(e.getBoundingClientRect(), e.id || e.tagName));
  return { hidden: false, gap, by, sun: `${Math.round(x)},${Math.round(y)}` };
});
for (const [w, h] of [[393, 852], [375, 667], [360, 740], [320, 568]] as const) for (const hour of [12, 22]) test(`the ${hour === 12 ? "sun" : "moon"} stays off the words, ${w} px wide`, async ({ app: page }) => {
  test.setTimeout(120_000); await page.setViewportSize({ width: w, height: h });
  await page.addInitScript((n) => { Date.prototype.getHours = () => n; }, hour);
  const bad: string[] = [], size = async (px: number) => { await page.evaluate((n) => { let s = document.getElementById("qa-size"); if (!s) { s = document.createElement("style"); s.id = "qa-size"; document.head.append(s); } s.textContent = `html{font-size:${n}px !important}`; }, px); };
  const look = async (n: string) => { for (const px of [23, 28, 40, 53, 17]) {
    await page.evaluate(() => scrollTo(0, 0)); await size(px); // once the page scrolls, the sky fades out on purpose
    await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange"))); await page.waitForTimeout(250); // back from Settings
    const back = await near(page); if (back.gap < GAP) bad.push(`${n}, ${px} px, text size changed: ${back.gap} px from "${back.by}" at ${back.sun}`);
    await page.evaluate(() => dispatchEvent(new Event("resize"))); await page.waitForTimeout(250); // drawn fresh at this size
    const fresh = await near(page); if (fresh.gap < GAP) bad.push(`${n}, ${px} px, fresh: ${fresh.gap} px from "${fresh.by}" at ${fresh.sun}`);
    if (process.env.QA_SHOTS && px !== 17) await page.screenshot({ path: `${process.env.QA_SHOTS}/${w}-${hour}-${n}-${px}.png` });
  } };
  await page.goto("/"); await UI.haveAccount(page).click(); await look("login"); await page.reload();
  await UI.getStarted(page).click(); await look("signup");
  await UI.nameField(page).fill("Maria"); await UI.emailField(page).fill(email()); await UI.passwordField(page).fill(PASSWORD); await UI.createAccount(page).click();
  await expect(UI.medicineSelect(page)).toBeVisible(); await look("medicine"); await UI.medicineSelect(page).selectOption("Zepbound"); await UI.next(page).click();
  await expect(UI.weightNow(page)).toBeVisible(); await look("weight"); await UI.weightNow(page).fill("212"); await UI.goalWeight(page).fill("170"); await UI.next(page).click();
  await expect(UI.confirmProtein(page)).toBeVisible(); await look("protein"); await UI.confirmProtein(page).click();
  await expect(UI.remindersNotNow(page)).toBeVisible(); await look("reminders"); await UI.remindersNotNow(page).click();
  await expect(UI.shareNo(page)).toBeVisible(); await look("share");
  expect(bad).toEqual([]);
});
