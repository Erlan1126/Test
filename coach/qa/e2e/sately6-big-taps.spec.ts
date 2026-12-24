// QA, Dec 24 2026. "Describe a meal" once left the Log a meal sheet open. Cause: the test's mouse pressed while the sheet
// was still rising, so press and lift landed on different rows. Real phones tap with a finger: that must work at any moment.
import { test, expect, signUpAndSetup, dismissPaywall, makePro } from "./fixtures";

for (const [name, width, height] of [["iPad", 820, 1180], ["small iPhone", 375, 667], ["iPhone", 393, 852]] as const)
test(`a finger tap on Describe a meal works while the sheet is still rising, ${name}`, async ({ app: page }) => {
  await page.setViewportSize({ width, height });
  await signUpAndSetup(page); await dismissPaywall(page); await makePro(page);
  const cdp = await page.context().newCDPSession(page);
  for (const wait of [0, 80, 160, 240, 400]) {
    // Aim where the row will be, the way a thumb that knows the menu does.
    const at = await page.evaluate(async (wait) => {
      (document.querySelector("#fab-log") as HTMLElement).click();
      await new Promise((r) => setTimeout(r, wait));
      const p = document.querySelector("#sheet .panel")!, all = p.getAnimations(), t = all.map((a) => a.currentTime);
      all.forEach((a) => a.finish());
      const b = document.querySelector("#sheet #desc")!.getBoundingClientRect();
      all.forEach((a, i) => { a.currentTime = t[i]; a.play(); });
      return { x: b.left + 60, y: b.top + b.height / 2 };
    }, wait);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
    await page.waitForTimeout(60);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(page.locator("#sheet h1"), `tapped ${wait} ms after opening`).toHaveText(/Share data with Anthropic|Describe/i);
    await page.locator("#sheet [data-close]").first().click();
    await expect(page.locator("#sheet")).toBeHidden();
  }
});
