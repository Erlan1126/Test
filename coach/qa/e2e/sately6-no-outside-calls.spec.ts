// Next update (Dec 16): the new serif (Fraunces) and the scene art must ship inside the app.
// No request may leave for font or asset CDNs: privacy listing, offline launch, no fallback-font flash.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";

const BANNED = /fonts\.googleapis\.com|fonts\.gstatic\.com|use\.typekit\.net|cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com/;

test("no font or asset CDN requests across welcome, setup and every tab", async ({ app: page }) => {
  const outside: string[] = [];
  page.on("request", (r) => { if (BANNED.test(r.url())) outside.push(r.url()); });
  await signUpAndSetup(page); await dismissPaywall(page);
  for (const tab of ["coach", "progress", "settings", "today"]) {
    await page.locator(`[data-tab="${tab}"]`).first().click();
    await page.waitForTimeout(400);
  }
  expect(outside, "fonts and art must be bundled in www").toEqual([]);
});
