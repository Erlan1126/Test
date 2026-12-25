// US app age laws (California AB 1043 from January 1, 2027, Texas SB 2420): the phone is asked once, its answer stays here.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const asked = (page: Page) => page.evaluate(() => (window as any).__qa.calls.filter((c: any) => c.plugin === "SatelyAge").length);
const kept = (page: Page) => page.evaluate(() => localStorage.getItem("CapacitorStorage.ageAsked"));
const adults = (page: Page) => page.getByRole("dialog", { name: /is for adults/ });

for (const platform of ["ios", "android"] as const) {
  test.describe(`${platform}: 18 or older`, () => {
    test.use({ qa: { platform, age: "adult" } as any });
    test("comes in, keeps only that the check is done, and is not asked again", async ({ app: page }) => {
      await page.goto("/"); await expect(UI.getStarted(page)).toBeVisible(); expect(await asked(page)).toBe(1); expect(await kept(page)).toBe("done");
      await page.reload(); await expect(UI.getStarted(page)).toBeVisible(); expect(await asked(page)).toBe(0);
    });
  });
  for (const age of ["notRequired", "none", "error"]) test.describe(`${platform}: ${age}`, () => {
    test.use({ qa: { platform, age } as any });
    test("comes in, and is asked again another day, not the same day", async ({ app: page }) => {
      await page.goto("/"); await expect(UI.getStarted(page)).toBeVisible(); expect(await asked(page)).toBe(1); expect(await kept(page)).toMatch(/^\d{4}-\d\d-\d\d$/);
      await page.reload(); await expect(UI.getStarted(page)).toBeVisible(); expect(await asked(page)).toBe(0);
      await page.evaluate(() => localStorage.setItem("CapacitorStorage.ageAsked", "2026-01-01"));
      await page.reload(); await expect(UI.getStarted(page)).toBeVisible(); expect(await asked(page)).toBe(1);
    });
  });
  test.describe(`${platform}: under 18`, () => {
    test.use({ qa: { platform, age: "minor" } as any });
    test("one calm screen, no request sent, asked at every open, and a later 18 or older answer opens the app", async ({ app: page }) => {
      const sent: string[] = []; page.on("request", (r) => { if (/\/api\//.test(r.url())) sent.push(r.url()); });
      await page.goto("/"); await expect(adults(page)).toBeVisible();
      await expect(UI.getStarted(page)).toBeHidden(); expect(await kept(page)).toBe("under18"); expect(sent).toEqual([]);
      if (process.env.QA_SHOTS) for (const c of ["light", "dark"] as const) { await page.emulateMedia({ colorScheme: c }); await page.waitForTimeout(600); await page.screenshot({ path: `${process.env.QA_SHOTS}/adults-${platform}-${c}.png` }); }
      await page.reload(); await expect(adults(page)).toBeVisible(); expect(await asked(page), "asked at every open").toBe(1);
      await page.addInitScript(() => { (window as any).__qa.age = "adult"; });
      await page.reload(); await expect(UI.getStarted(page)).toBeVisible(); await expect(adults(page)).toHaveCount(0); expect(await kept(page)).toBe("done");
    });
    for (const later of ["none", "error", "notRequired"]) test(`stays on that screen when the next answer is ${later}`, async ({ app: page }) => {
      await page.goto("/"); await expect(adults(page)).toBeVisible();
      await page.addInitScript((a) => { (window as any).__qa.age = a; }, later);
      await page.reload(); await expect(adults(page)).toBeVisible(); await page.waitForTimeout(500);
      await expect(adults(page)).toBeVisible(); expect(await asked(page)).toBe(1); expect(await kept(page)).toBe("under18");
    });
  });
}

test.describe("a phone that answers late", () => {
  test.use({ qa: { age: "minor", ageWait: 4000 } as any });
  test("the app opens without waiting, then the answer still counts", async ({ app: page }) => {
    await page.goto("/"); await expect(UI.getStarted(page)).toBeVisible({ timeout: 3500 });
    await expect(adults(page)).toBeVisible({ timeout: 8000 }); await expect(UI.getStarted(page)).toBeHidden();
  });
});

test.describe("under 18, answered late, while the server no longer knows the sign-in", () => {
  test.use({ qa: { age: "minor", ageWait: 1700 } as any });
  test("the silent log out behind the screen keeps the note", async ({ app: page }) => {
    await page.addInitScript(() => { if (!localStorage.getItem("CapacitorStorage.ageAsked")) { localStorage.setItem("CapacitorStorage.token", "gone"); localStorage.setItem("CapacitorStorage.uid", "1"); } });
    await page.route("**/api/me*", async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.fulfill({ status: 401, contentType: "application/json", body: "{}" }); });
    await page.goto("/"); await expect(adults(page)).toBeVisible();
    await page.waitForTimeout(2500);
    expect(await kept(page)).toBe("under18"); await expect(adults(page)).toBeVisible();
    await page.reload(); await expect(adults(page)).toBeVisible({ timeout: 1000 });
  });
});

test.describe("the answer stays on the phone", () => {
  test.use({ qa: { age: "adult" } as any });
  test("it is in no request, and log out forgets it", async ({ app: page }) => {
    const bodies: string[] = []; page.on("request", (r) => bodies.push(`${r.url()} ${r.postData() || ""}`));
    await signUpAndSetup(page); await dismissPaywall(page);
    expect(bodies.filter((b) => /ageAsked|SatelyAge|"adult"|age_?range/i.test(b))).toEqual([]);
    expect(await kept(page)).toBe("done");
    await UI.tabMe(page).click(); await page.locator("#screen #acct").click(); await page.locator("#sheet #out").click();
    await expect(UI.getStarted(page)).toBeVisible(); expect(await kept(page)).toBeNull();
  });
});

for (const platform of ["ios", "android"] as const) test.describe(`${platform}: the adults screen at the largest text on a small phone`, () => {
  test.use({ qa: { platform, age: "minor" } as any, viewport: { width: 320, height: 568 } });
  test("scrolls, nothing overlaps or runs off, and the link is easy to tap", async ({ app: page }) => {
    await page.goto("/"); await expect(adults(page)).toBeVisible();
    for (const size of ["", "40px"]) {
      await page.evaluate((s) => { document.documentElement.style.fontSize = s; window.dispatchEvent(new Event("resize")); }, size); await page.waitForTimeout(200);
      const link = page.getByRole("link", { name: "Help and support" }); await link.scrollIntoViewIfNeeded();
      const m = await page.evaluate(() => { const el = document.querySelector("#adults")!, l = el.querySelector(".link")!.getBoundingClientRect(), w = [...el.querySelectorAll(".hero>p")].pop()!.getBoundingClientRect();
        return { tall: l.height, gap: l.top - w.bottom, wide: el.scrollWidth - el.clientWidth, end: l.bottom <= innerHeight }; });
      expect(m.tall).toBeGreaterThanOrEqual(48); expect(m.gap).toBeGreaterThanOrEqual(0); expect(m.wide).toBeLessThanOrEqual(0); expect(m.end).toBe(true);
      await expect(link).toHaveAttribute("href", /^https:\/\/goodserving\.app\/support$/);
      if (process.env.QA_SHOTS) await page.screenshot({ path: `${process.env.QA_SHOTS}/small-${platform}-${size || "normal"}.png` });
    }
  });
});
