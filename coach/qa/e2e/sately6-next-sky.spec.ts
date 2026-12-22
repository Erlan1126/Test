// Today's sky keeps its gradient (Design 74). The water sheet behind the pinned sky once covered it, so the top of the
// screen and the horizon were one flat colour, in every mode, and no other test looked at it.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";

for (const scheme of ["light", "dark"] as const) test.describe(scheme, () => {
  test.use({ colorScheme: scheme });
  test("Today's sky is a gradient at the top, and open water once scrolled", async ({ app: page }) => {
    await page.clock.setFixedTime(new Date(`2026-12-14T${scheme === "dark" ? "20:40" : "13:10"}:00-05:00`));
    await page.goto("/");
    await signUpAndSetup(page, { name: "Maria", weight: "212", goal: "170" });
    await dismissPaywall(page);
    await expect(page.locator("#scene-sky")).toBeAttached();
    await page.evaluate(() => scrollTo(0, 0));
    await expect(page.locator("html")).not.toHaveClass(/scrolled/);
    // average colour of a thin strip at the left edge, where there is no text, cloud or sun
    const strip = async (y: number) => {
      const png = (await page.screenshot({ clip: { x: 0, y, width: 6, height: 4 }, animations: "disabled" })).toString("base64");
      return page.evaluate(async (b) => {
        const i = new Image(); i.src = `data:image/png;base64,${b}`; await i.decode();
        const c = document.createElement("canvas"); c.width = i.width; c.height = i.height;
        const g = c.getContext("2d")!; g.drawImage(i, 0, 0);
        const d = g.getImageData(0, 0, i.width, i.height).data; const s = [0, 0, 0];
        for (let k = 0; k < d.length; k += 4) for (let n = 0; n < 3; n++) s[n] += d[k + n];
        return s.map((v) => v / (d.length / 4));
      }, png);
    };
    const far = (a: number[], b: number[]) => a.reduce((t, v, n) => t + Math.abs(v - b[n]), 0);
    expect(far(await strip(2), await strip(130)), "top of the sky against lower sky").toBeGreaterThan(scheme === "dark" ? 8 : 25);
    await page.evaluate(() => scrollTo(0, 200));
    await expect(page.locator("html")).toHaveClass(/scrolled/);
    await expect.poll(() => page.evaluate(() => getComputedStyle(document.querySelector("#scene-sea")!, "::after").opacity)).toBe("0");
  });
});
