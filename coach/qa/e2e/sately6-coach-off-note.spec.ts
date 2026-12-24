// The note after "Don't allow" is seen at once: above the message box, with the person's words kept, at every size and text size.
import { test, expect, signUpAndSetup, dismissPaywall, makePro } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";
const OUT = process.env.QA_SHOTS;
const no = (p: Page) => UI.sheet(p).getByRole("button", { name: /don't allow/i });
for (const [name, viewport, big, dark] of [["small", { width: 320, height: 568 }, false, false], ["iphone", { width: 393, height: 852 }, false, false], ["iphone-dark", { width: 393, height: 852 }, false, true], ["big-text", { width: 393, height: 852 }, true, false]] as const) {
  test.describe(name, () => {
    test.use({ viewport, colorScheme: dark ? "dark" : "light" });
    test("the note is in view, one at a time, and the words stay in the box", async ({ app: p }) => {
      await signUpAndSetup(p); await dismissPaywall(p); await makePro(p); await p.reload(); await expect(UI.tabToday(p)).toBeVisible();
      if (big) await p.addStyleTag({ content: "html{font-size:26px!important}" });
      await p.locator('#tabs [data-tab="coach"]').click();
      for (let i = 0; i < 2; i++) {
        await p.locator("#cmsg").fill("I don't see a way out anymore"); await p.locator("#csend").click();
        await expect(UI.allowAi(p)).toBeVisible(); await no(p).click(); await expect(p.locator("#sheet")).toBeHidden();
        const note = p.locator(".bubble.note"); await expect(note).toHaveCount(1);
        await expect(p.locator("#cmsg")).toHaveValue("I don't see a way out anymore");
        await p.waitForTimeout(600);
        const n = (await note.boundingBox())!, box = (await p.locator("#cmp").boundingBox())!;
        expect(n.y, "starts on the screen").toBeGreaterThanOrEqual(0);
        expect(n.y + n.height, "ends above the message box").toBeLessThanOrEqual(box.y + 1);
      }
      if (OUT) await p.screenshot({ path: `${OUT}/off-note-${name}.png` });
      await p.locator("#cmsg").fill("What should I eat?"); await p.locator("#csend").click(); await UI.allowAi(p).click();
      await expect(p.locator(".bubble.me")).toHaveCount(1); await expect(p.locator(".bubble.note")).toHaveCount(0);
    });
  });
}
