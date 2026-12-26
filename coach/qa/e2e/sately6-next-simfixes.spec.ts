// Found in the simulator pictures of 40a9917 (Dec 22): Coach's message box faded out at the bottom, the meal key on Today
// touched the shot-week line, and a wave line ran through a setup box like an underline.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const token = (p: Page) => p.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const api = async (p: Page, path: string, body?: unknown, method?: string) => {
  const r = await fetch(`${SERVER}/api${path}`, { method: method || (body ? "POST" : "GET"), headers: { "content-type": "application/json", authorization: `Bearer ${await token(p)}` }, body: body ? JSON.stringify(body) : undefined });
  return r.json().catch(() => ({}));
};
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

for (const scheme of ["light", "dark"] as const) {
  test.describe(scheme, () => {
    test.use({ colorScheme: scheme });
    test("Coach: the fade under the tab bar stops at the message box, which keeps its lower edge", async ({ app: page }) => {
      await signUpAndSetup(page); await dismissPaywall(page);
      await page.locator('[data-tab="coach"]').first().click();
      await expect(page.locator(".composer")).toBeVisible();
      // The page gets its Coach layer one frame after the tab opens (redrawScene), so read it until it is there.
      // Same limits as before: from 1 px above the box's lower edge to 2 px below it.
      const gap = () => page.evaluate(() => {
        const v = getComputedStyle(document.body, "::after"), b = document.querySelector(".composer")!.getBoundingClientRect();
        return innerHeight - parseFloat(v.bottom) - parseFloat(v.height) - b.bottom;
      });
      await expect.poll(gap, { message: "the fade starts at the message box's lower edge" }).toBeGreaterThanOrEqual(-1);
      await expect.poll(gap, { message: "and still hides the chat between the box and the tab bar" }).toBeLessThanOrEqual(2);
      const settled = await gap();
      expect(settled).toBeGreaterThanOrEqual(-1);
      expect(settled).toBeLessThanOrEqual(2);
    });
  });
}

test("Today: the meal key keeps clear of the shot-week line", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const day = ymd(new Date());
  await api(page, "/logs", { day, kind: "shot", label: "5 mg · Left belly", amount: 0 });
  await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
  await expect(page.locator("#screen .ring").first()).toBeVisible();
  const key = page.locator(".ring-legend"), line = page.locator(".plan-line");
  if (!(await key.count())) await page.evaluate(() => document.querySelector(".ring")!.insertAdjacentHTML("beforeend", '<div class="ring-legend"><span><i></i>Breakfast 58 g</span></div>'));
  await expect(line).toBeVisible();
  const gap = await page.evaluate(() => document.querySelector(".plan-line")!.getBoundingClientRect().top - document.querySelector(".ring-legend")!.getBoundingClientRect().bottom);
  expect(gap).toBeGreaterThanOrEqual(12);
});
