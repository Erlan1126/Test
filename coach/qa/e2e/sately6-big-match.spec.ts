// The corrections after comparing the big update with his approved pictures (Dec 24).
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { UI } from "./ui";

test("Reminders: every switch lines up at the right edge, the time sits before it, and a line parts each row", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.tabMe(page).click(); await page.locator("#rem").click();
  await expect(UI.sheet(page).getByText("The day before your shot")).toBeVisible();
  const r = await UI.sheet(page).evaluate((s) => ({
    rights: [...s.querySelectorAll(".toggle i")].map((i) => Math.round(i.getBoundingClientRect().right)),
    gaps: [...s.querySelectorAll(".timerow")].map((t) => t.querySelector(".toggle i")!.getBoundingClientRect().left - t.querySelector(".timebtn")!.getBoundingClientRect().right),
    lines: [...s.querySelectorAll(".card > .timerow + *, .card > .toggle + .toggle")].map((e) => parseFloat(getComputedStyle(e).borderTopWidth)),
  }));
  expect(new Set(r.rights).size, `switch edges ${r.rights}`).toBe(1);
  for (const g of r.gaps) expect(g).toBeGreaterThanOrEqual(8);
  for (const l of r.lines) expect(l, "a line above the row").toBeGreaterThan(0);
});

test("Calendar: no title shows behind the open panel, it comes back after, and a dot is nearer its own date than the next", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const title = page.locator(".sky .greet");
  await page.locator("#cal").click();
  await expect(title).toHaveCSS("opacity", "0");
  await page.locator("#dp-t").click();
  const [own, next] = await page.locator(".dp-m").evaluate((m) => {
    const b = [...m.querySelectorAll("[data-d]")], a = b[7], c = b[14], text = (e: Element) => { const g = document.createRange(); g.selectNodeContents(e.querySelector("b")!); return g.getBoundingClientRect(); };
    const dot = a.querySelector("i")!.getBoundingClientRect(); return [dot.top - text(a).bottom, text(c).top - dot.bottom];
  });
  expect(next, `own ${own}, next ${next}`).toBeGreaterThan(own * 1.5);
  await page.keyboard.press("Escape");
  await expect(title).toHaveCSS("opacity", "1");
});

test.describe("largest text on the small iPhone", () => {
  test.use({ viewport: { width: 375, height: 667 } });
  test("the colour key, the day table and the ways to log stay inside, with whole words", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    const me = await page.evaluate(() => ({ token: localStorage.getItem("CapacitorStorage.token"), day: new Date().toLocaleDateString("en-CA") }));
    for (let i = 0; i < 6; i++) {
      const day = new Date(Date.parse(me.day + "T12:00:00Z") - i * 864e5).toISOString().slice(0, 10);
      const r = await fetch(`${SERVER}/api/meals`, { method: "POST", headers: { authorization: `Bearer ${me.token}`, "content-type": "application/json" },
        body: JSON.stringify({ day, quick: { name: "Turkey wrap", protein_g: 104, fiber_g: 4, calories: 400 } }) });
      expect(r.ok).toBe(true);
    }
    await page.reload(); await expect(page.locator("#meals .meal").first()).toBeVisible();
    await page.addStyleTag({ content: "html{font-size:53px!important}" });
    await page.evaluate(() => dispatchEvent(new Event("resize")));
    await expect(page.locator("html")).toHaveAttribute("data-big-type", "");
    await UI.addMeal(page).click();
    await expect(page.locator("#sheet .list>button").first()).toBeVisible();
    // A word is whole when the row's text is no wider than its longest line allows without breaking inside a word.
    const broken = await page.locator("#sheet .list>button .grow1").evaluateAll((rows) => rows.filter((r) => {
      const node = r.firstChild!, text = node.textContent || ""; const g = document.createRange();
      return [...text.matchAll(/\S+/g)].some((w) => { g.setStart(node, w.index!); g.setEnd(node, w.index! + w[0].length); return new Set([...g.getClientRects()].map((c) => Math.round(c.top))).size > 1; }) || r.scrollWidth > r.clientWidth + 1;
    }).map((r) => r.textContent));
    expect(broken).toEqual([]);
    await page.keyboard.press("Escape");
    await UI.tabProgress(page).click();
    await page.locator("details.more:has(table) summary").click();
    const out = await page.locator(".grid28-key span, details.more table, details.more table :is(td,th)").evaluateAll((els) => els.filter((e) => {
      const r = e.getBoundingClientRect(), c = e.closest(".card,details.more")!.getBoundingClientRect(); return r.width > 0 && (r.left < c.left - 1 || r.right > c.right + 1); }).map((e) => e.textContent!.slice(0, 40)));
    expect(out).toEqual([]);
  });
});
