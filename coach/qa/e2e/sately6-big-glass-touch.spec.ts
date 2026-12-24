// Alejandro, Dec 24 2026: "when you click the ai bubble text it turns from glass to solid white or dark."
// Nothing on iPhone may get more solid when it is tapped or typed in. The gate missed it because every picture was taken at
// rest. Android is solid on purpose, and so is iPhone with Reduce Transparency.
import { test, expect, signUpAndSetup, dismissPaywall, makePro } from "./fixtures";
import { UI, settled } from "./ui"; import type { Page, Locator } from "@playwright/test";

/** What a surface is made of: how solid (0 clear, 1 solid), its colour and its blur. Counts the glass drawn in ::before and ::after too. */
type Look = { solid: number; colour: number[]; blur: number };
const LOOK = `(n) => { const cv = document.createElement("canvas"); cv.width = cv.height = 1; const c = cv.getContext("2d", { willReadFrequently: true });
  let clear = 1, blur = 0, colour = [0, 0, 0], most = 0;
  for (const part of [null, "::before", "::after"]) { const s = getComputedStyle(n, part); if (part && (s.content === "none" || s.content === "normal" || s.opacity === "0")) continue;
    c.clearRect(0, 0, 1, 1); c.fillStyle = "rgba(0,0,0,0)"; c.fillStyle = s.backgroundColor; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data, a = d[3] / 255;
    clear *= 1 - a; if (a > most) { most = a; colour = [d[0], d[1], d[2]]; } const b = /blur\\(([\\d.]+)px/.exec(s.backdropFilter || s.webkitBackdropFilter || ""); if (b) blur = Math.max(blur, +b[1]); }
  return { solid: Math.round((1 - clear) * 100) / 100, colour, blur }; }`;
const look = (p: Page, sel: string): Promise<Look> => p.evaluate(`(${LOOK})(document.querySelector(${JSON.stringify(sel)}))`) as Promise<Look>;
/** The most solid fill among a field and the boxes drawn around it. */
const fill = (f: Locator) => f.evaluate((n, src) => { const L = (0, eval)(src); let most = 0;
  for (let e: Element | null = n, i = 0; e && i < 3 && !e.matches(".panel,#screen,#sheet,body"); e = e.parentElement, i++) most = Math.max(most, L(e).solid); return most; }, LOOK);
/** Taps and types in every text box on show, and lists the ones that got more solid. */
async function touchAll(p: Page, root: string, where: string) {
  const bad: string[] = [], all = p.locator(`${root} :is(textarea,input:not([type=checkbox],[type=radio],[type=file],[type=range],[type=hidden]))`);
  await expect(all.first(), `${where}: first text box`).toBeVisible(); const n = await all.count(); let seen = 0;
  for (let i = 0; i < n; i++) {
    const f = all.nth(i); if (!(await f.isVisible())) continue; seen++;
    await p.evaluate(() => (document.activeElement as HTMLElement)?.blur()); await p.waitForTimeout(350);
    const rest = await fill(f); await f.focus(); await p.waitForTimeout(350); const tapped = await fill(f);
    if (tapped > rest + 0.03) bad.push(`${where}, "${await f.evaluate((e: any) => e.labels?.[0]?.textContent?.trim() || e.placeholder || e.id)}": ${rest} at rest, ${tapped} tapped`);
  }
  expect(seen, `${where}: text boxes found`).toBeGreaterThan(0);
  return bad;
}
for (const scheme of ["light", "dark"] as const) test.describe(`iPhone ${scheme}`, () => {
  test.use({ qa: { platform: "ios" } as any, colorScheme: scheme, reducedMotion: "reduce" });
  test("nothing gets more solid when it is tapped", async ({ app: p }) => {
    const bad: string[] = [], sc = p.locator("#screen"), sh = p.locator("#sheet");
    const shut = async () => { for (let i = 0; i < 4 && await sh.isVisible(); i++) { await p.keyboard.press("Escape"); await p.waitForTimeout(400); } await expect(sh).toBeHidden(); };
    await p.goto("/"); await signUpAndSetup(p); await dismissPaywall(p); await makePro(p); await p.reload(); await expect(UI.tabToday(p)).toBeVisible();
    await p.locator("#fab-log").click(); await settled(p); await sh.locator("#find").click(); await expect(sh.locator("#fq")).toBeVisible(); await settled(p); bad.push(...await touchAll(p, "#sheet", "Search foods")); await shut();
    await sc.locator("#weigh").click(); await settled(p); bad.push(...await touchAll(p, "#sheet", "Weigh in")); await shut();
    await p.locator('#tabs [data-tab="settings"]').click();
    await sc.locator("#prefs").click(); await settled(p); bad.push(...await touchAll(p, "#sheet", "Food preferences")); await shut();
    await sc.locator("#help").click(); await settled(p); await sh.locator("#feedback").click(); await settled(p); bad.push(...await touchAll(p, "#sheet", "Send feedback")); await shut();
    await p.locator('#tabs [data-tab="coach"]').click(); await p.waitForTimeout(500); bad.push(...await touchAll(p, "#screen", "Coach"));
    expect(bad, "more solid when tapped:\n" + bad.join("\n")).toEqual([]);
  });

  // They picked the new glass on Dec 24: the bar at the bottom is the same material as the cards on Today.
  test("the bottom menu and the camera button are the same glass as a Today card", async ({ app: p }) => {
    await p.goto("/"); await signUpAndSetup(p); await dismissPaywall(p); await expect(UI.tabToday(p)).toBeVisible();
    const card = await look(p, ".hero-ring");
    for (const sel of ["#tabs", "#fab-log"]) {
      const bar = await look(p, sel), say = `${sel} ${JSON.stringify(bar)} against the card ${JSON.stringify(card)}`;
      expect.soft(Math.abs(bar.solid - card.solid), "as see-through: " + say).toBeLessThanOrEqual(0.05);
      expect.soft(Math.max(...bar.colour.map((v, i) => Math.abs(v - card.colour[i]))), "same colour: " + say).toBeLessThanOrEqual(12);
      expect.soft(bar.blur, "blurred: " + say).toBeGreaterThanOrEqual(card.blur);
    }
  });
});
