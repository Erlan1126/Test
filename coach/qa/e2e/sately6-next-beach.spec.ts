// The setup steps keep the beach at the foot of the screen (approved Dec 16, lost Dec 19, back with Design 74). It is
// pinned like the sea, sits under the last button, and the tabs have none.
import { test, expect } from "./fixtures";
import { UI } from "./ui";

test("setup has the beach under its last button on every step, Today and Welcome have none", async ({ app: page }) => {
  await page.setViewportSize({ width: 393, height: 852 });
  const sand = page.locator("#scene-band .sand");
  const clear = async (step: string) => {
    await expect(sand, step).toHaveCount(1);
    await expect.poll(() => page.evaluate(() => {
      const last = Math.max(...[...document.querySelectorAll("#screen button")].filter((e) => (e as HTMLElement).offsetParent).map((e) => e.getBoundingClientRect().bottom));
      const s = document.querySelector("#scene-band .sand")?.getBoundingClientRect();
      return !!s && s.top - last >= 8 && s.bottom >= innerHeight - 1;
    }), step).toBe(true);
    // Clouds stay off the heading and Back, and the hill stays under the words (Design 75).
    await expect.poll(() => page.evaluate(() => {
      const h = document.querySelector("#screen h1")!, rg = document.createRange(); rg.selectNodeContents(h);
      const top = h.getBoundingClientRect().top, words = [...rg.getClientRects(), ...[...document.querySelectorAll("#screen button")].map((b) => b.getBoundingClientRect()).filter((b) => b.height && b.bottom <= top + 4)];
      const hit = (sel: string, slack: number) => [...document.querySelectorAll(sel)].some((e) => { const c = e.getBoundingClientRect(); return words.some((w) => c.left < w.right && c.right > w.left && c.top < w.bottom - slack && c.bottom > w.top); });
      return hit("#scene-band .cl", 0) || hit("#scene-band .hd", 2);
    }), step + ": scenery behind the words").toBe(false);
    // A wave line through a box or a label read as an underline in the simulator (Dec 22).
    await expect.poll(() => page.evaluate(() => {
      const boxes = [...document.querySelectorAll("#screen input, #screen select, #screen label, #screen form > *")].map((e) => e.getBoundingClientRect()).filter((b) => b.height);
      return [...document.querySelectorAll('#scene-band path[stroke="url(#brip)"]')].filter((e) => { const c = e.getBoundingClientRect(); return boxes.some((b) => c.left < b.right && c.right > b.left && c.top < b.bottom && c.bottom > b.top); }).length;
    }), step + ": wave lines behind the boxes").toBe(0);
  };
  await page.goto("/");
  await expect(UI.getStarted(page)).toBeVisible(); await expect(sand).toHaveCount(0);
  await UI.getStarted(page).click();
  await UI.nameField(page).fill("Maria"); await UI.emailField(page).fill(`beach-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`); await UI.passwordField(page).fill("correct-horse-9");
  await UI.createAccount(page).click();
  await UI.medicineSelect(page).selectOption("Zepbound"); await clear("medicine");
  await UI.next(page).click(); await expect(UI.weightNow(page)).toBeVisible(); await clear("weight");
  await UI.weightNow(page).fill("212"); await UI.goalWeight(page).fill("170"); await clear("weight, typing");
  await UI.next(page).click(); await expect(UI.confirmProtein(page)).toBeVisible(); await clear("protein goal");
  await UI.confirmProtein(page).click(); await expect(UI.remindersOn(page)).toBeVisible(); await clear("reminders");
  await UI.remindersOn(page).click(); await expect(UI.shareNo(page)).toBeVisible(); await clear("share");
  await UI.shareNo(page).click();
  await expect(UI.tabToday(page)).toBeVisible(); await expect(page.locator("#scene-sea")).toBeAttached();
  await expect(page.locator(".sand")).toHaveCount(0);
});
