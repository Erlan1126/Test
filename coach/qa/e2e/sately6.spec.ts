// Goodserving 6: a check-off must mean something (Alejandro, Dec 12: "you can just click it without even
// doing the thing, and it will just check like you did it"). Strength needs a type and minutes, shows
// what was logged, and can be removed.
import { test, expect, signUpAndSetup, dismissPaywall, SERVER } from "./fixtures";
import { makePro } from "./fixtures";
import type { Page } from "@playwright/test";
import { UI } from "./ui";

const localDay = () => { const x = new Date(); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`; };
const strengthLogs = async (page: Page) => {
  const token = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
  const d = await (await fetch(`${SERVER}/api/day?day=${localDay()}`, { headers: { authorization: `Bearer ${token}` } })).json();
  return d.logs.filter((l: { kind: string }) => l.kind === "strength");
};
const tile = (p: Page) => p.locator("#strength");
const sheet = (p: Page) => p.locator("#sheet");
const logBtn = (p: Page) => sheet(p).getByRole("button", { name: /^log session$/i });

test.describe("strength check-off", () => {
  test("one tap logs nothing: it asks what you did and for how long, then shows it", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await tile(page).click();
    await expect(sheet(page)).toContainText(/log strength/i);
    expect(await strengthLogs(page), "opening the sheet logs nothing").toHaveLength(0);
    await expect(logBtn(page)).toBeDisabled();
    await sheet(page).getByRole("button", { name: /^weights$/i }).click();
    await expect(sheet(page).getByRole("button", { name: /^weights$/i })).toHaveAttribute("aria-pressed", "true");
    await expect(logBtn(page), "a type alone isn't enough").toBeDisabled();
    await sheet(page).getByRole("button", { name: /^30$/ }).click();
    await expect(logBtn(page)).toBeEnabled();
    await logBtn(page).click();
    await expect(sheet(page)).toBeHidden();
    await expect(tile(page)).toContainText(/weights, 30 min/i);
    const logs = await strengthLogs(page);
    expect(logs.map((l) => [l.label, l.amount])).toEqual([["Weights", 30]]);
    await page.reload();
    await expect(tile(page)).toContainText(/weights, 30 min/i);
  });

  test("Cancel logs nothing, and a done session can be removed", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await tile(page).click();
    await sheet(page).getByRole("button", { name: /^bands$/i }).click();
    await sheet(page).getByRole("button", { name: /^cancel$/i }).click();
    await expect(sheet(page)).toBeHidden();
    expect(await strengthLogs(page), "Cancel logged a session").toHaveLength(0);
    await expect(tile(page)).not.toContainText(/done/i);

    await tile(page).click();
    await sheet(page).getByRole("button", { name: /^bodyweight$/i }).click();
    await sheet(page).getByRole("button", { name: /^20$/ }).click();
    await logBtn(page).click();
    await expect(tile(page)).toContainText(/bodyweight, 20 min/i);
    await tile(page).click();
    await sheet(page).getByRole("button", { name: /remove session/i }).click();
    await expect(sheet(page)).toBeHidden();
    await expect(tile(page)).not.toContainText(/bodyweight/i);
    expect(await strengthLogs(page)).toHaveLength(0);
  });

  test("double-tapping Log session on a slow connection saves one session", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await page.route("**/api/logs", async (r) => { if (r.request().method() === "POST") await new Promise((ok) => setTimeout(ok, 1200)); await r.continue(); });
    await tile(page).click();
    await sheet(page).getByRole("button", { name: /^class$/i }).click();
    await sheet(page).getByRole("button", { name: /^45$/ }).click();
    await logBtn(page).dblclick();
    await expect(tile(page)).toContainText(/class, 45 min/i);
    expect(await strengthLogs(page)).toHaveLength(1);
  });

  test("Undo on the saved toast takes the session back off", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await tile(page).click();
    await sheet(page).getByRole("button", { name: /^weights$/i }).click();
    await sheet(page).getByRole("button", { name: /^30$/ }).click();
    await logBtn(page).click();
    await page.locator("#toast").getByRole("button", { name: /^undo$/i }).click();
    await expect(page.locator("#toast")).toContainText(/removed/i);
    await expect(tile(page)).not.toContainText(/weights/i);
    expect(await strengthLogs(page)).toHaveLength(0);
  });

  test("two sessions: each has its own Remove, and removing one keeps the other", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await tile(page).click();
    await sheet(page).getByRole("button", { name: /^weights$/i }).click();
    await sheet(page).getByRole("button", { name: /^20$/ }).click();
    await logBtn(page).click();
    await expect(tile(page)).toContainText(/weights, 20 min/i);
    await tile(page).click();
    await sheet(page).getByRole("button", { name: /log another session/i }).click();
    await sheet(page).getByRole("button", { name: /^bands$/i }).click();
    await sheet(page).getByRole("button", { name: /^30$/ }).click();
    await logBtn(page).click();
    await expect(tile(page)).toContainText(/bands, 30 min/i);
    await tile(page).click();
    await sheet(page).getByRole("button", { name: "Remove session: Weights, 20 min" }).click();
    await expect(tile(page)).not.toContainText(/weights/i);
    expect((await strengthLogs(page)).map((l) => [l.label, l.amount])).toEqual([["Bands", 30]]);
  });

  test("guided session: finishing before any set logs nothing; one set then Finish early logs it", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page);
    await tile(page).click();
    await sheet(page).getByRole("button", { name: /start a guided session/i }).click();
    await expect(page.locator(".player")).toBeVisible();
    await page.locator("#p-end").click();
    await expect(sheet(page)).toBeHidden();
    expect(await strengthLogs(page), "nothing done, nothing logged").toHaveLength(0);

    await tile(page).click();
    await sheet(page).getByRole("button", { name: /start a guided session/i }).click();
    await page.locator("#p-done").click();
    await page.locator("#p-end").click();
    await expect(sheet(page)).toContainText(/session done/i);
    await page.locator("#p-log").click();
    await expect(sheet(page)).toBeHidden();
    const logs = await strengthLogs(page);
    expect(logs).toHaveLength(1);
    expect(logs[0].label).toBe("Guided");
    expect(logs[0].amount).toBeGreaterThanOrEqual(1);
    await expect(tile(page)).toContainText(/guided/i);
  });
});

test("Undo on a water tap takes it back on the phone and the server", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const token = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
  const water = async () => (await (await fetch(`${SERVER}/api/day?day=${localDay()}`, { headers: { authorization: `Bearer ${token}` } })).json()).logs.filter((l) => l.kind === "water").length;
  await page.locator("#screen").getByRole("button", { name: /add 8 (ounces|oz)/i }).click();
  await expect.poll(water).toBe(1);
  await page.locator("#toast").getByRole("button", { name: /^undo$/i }).click();
  await expect(page.locator("#toast")).toContainText(/removed/i);
  await expect.poll(water).toBe(0);
});

// ---------- Goodserving 6b ----------
const api = async (page: Page, path: string) => {
  const token = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
  return (await fetch(`${SERVER}/api${path}`, { headers: { authorization: `Bearer ${token}` } })).json();
};

test("photo estimate: shows a range and one question; Bigger narrows it and updates the meal", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await page.locator("#fab-log").click();
  await sheet(page).getByRole("button", { name: /take a photo/i }).click();
  await sheet(page).getByRole("button", { name: /allow|ok|continue/i }).first().click();
  await expect(page.locator("#m-range")).toHaveText(/^32\s*–\s*45$/);
  await expect(sheet(page).locator(".clarify")).toContainText(/palm/i);
  await sheet(page).getByRole("button", { name: /^bigger$/i }).click();
  await expect(page.locator("#m-range")).toHaveText(/^39\s*–\s*45$/);
  await expect(sheet(page).getByRole("button", { name: /^bigger$/i })).toHaveAttribute("aria-pressed", "true");
  await expect.poll(async () => (await api(page, `/day?day=${localDay()}`)).meals.map((m) => m.protein_g)).toEqual([42]);
  await sheet(page).getByRole("button", { name: /^done$/i }).click();
  await expect(page.locator("#screen")).toContainText(/39 to 45 g protein/i);
});

test.describe("what your coach knows", () => {
  const open = async (page: Page) => {
    await page.locator("#tabs").getByRole("button", { name: /^(me|you)$/i }).click();
    await page.getByRole("button", { name: /edit food preferences/i }).click(); // 6.6: "Food preferences" (spec 16 §6)
    await expect(sheet(page)).toContainText(/food preferences/i);
  };
  const add = async (page: Page, k: "likes" | "avoid", v: string) => { await page.locator(`#ci-${k}`).fill(v); await page.locator(`#ci-${k}`).press("Enter"); };

  test("duplicates are refused, nothing saves until Save, and Save reaches the server", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page); await makePro(page); // 6.9: adding preferences is Pro
    await open(page);
    await add(page, "likes", "Eggs");
    await add(page, "likes", "eggs");
    await expect(page.locator("#cg-likes .chip")).toHaveCount(1);
    await sheet(page).getByRole("button", { name: /^close$/i }).first().click();
    await sheet(page).getByRole("button", { name: /discard changes/i }).click(); // 6.6: unsaved edits ask first
    await expect(sheet(page)).toBeHidden();
    expect((await api(page, "/prefs")).likes ?? [], "Cancel saved something").toEqual([]);
    await open(page);
    await expect(page.locator("#cg-likes .chip")).toHaveCount(0);
    await add(page, "likes", "Eggs");
    await add(page, "avoid", "Spicy food");
    await page.locator("#cm-note").fill("x".repeat(280));
    await expect(page.locator("#cm-count")).toHaveClass(/near/);
    await page.locator("#cm-save").click();
    await expect(sheet(page)).toBeHidden();
    const p = await api(page, "/prefs");
    expect([p.likes, p.avoid, p.notes.length]).toEqual([["Eggs"], ["Spicy food"], 280]);
  });

  test("12 is the limit, and Clear everything asks first, then clears", async ({ app: page }) => {
    await signUpAndSetup(page); await dismissPaywall(page); await makePro(page); // 6.9: adding preferences is Pro
    await open(page);
    for (let i = 1; i <= 12; i++) await add(page, "likes", `Food ${i}`);
    await expect(page.locator("#cg-likes .chip")).toHaveCount(12);
    await expect(page.locator("#ci-likes")).toBeDisabled();
    await page.locator("#cm-save").click();
    await expect(sheet(page)).toBeHidden();
    expect((await api(page, "/prefs")).likes).toHaveLength(12);
    await open(page);
    await page.locator("#cm-clear").click();
    await expect(sheet(page)).toContainText(/clear your food preferences/i);
    expect((await api(page, "/prefs")).likes, "nothing cleared before confirming").toHaveLength(12);
    await page.locator("#cm-yes").click();
    await expect.poll(async () => (await api(page, "/prefs")).likes).toEqual([]);
  });
});

// The floating "Log meal" must never sit over another control (QA, Dec 12: it covered Fluids "+ 8 oz",
// so a tap meant for water opened Log meal). Scroll Today in 40 px steps on the small and large phones.
// Since a6e82a6 it sits in the tab bar row: it must not cover a tab either.
test.describe("floating Log meal button", () => {
  for (const [name, size] of [["SE", { width: 375, height: 667 }], ["Pro Max", { width: 440, height: 956 }]] as const) {
    test(`never shows over a control while Today scrolls (${name})`, async ({ app: page }) => {
      await page.setViewportSize(size);
      await signUpAndSetup(page); await dismissPaywall(page);
      await expect(page.locator("#screen")).toContainText(/protein/i);
      const scroller = await page.evaluate(() => {
        const s = document.scrollingElement!; if (s.scrollHeight > innerHeight + 10) return "doc";
        const el = [...document.querySelectorAll<HTMLElement>("*")].find((e) => /auto|scroll/.test(getComputedStyle(e).overflowY) && e.scrollHeight > e.clientHeight + 10);
        if (el) el.setAttribute("data-qa-scroller", "1"); return el ? "el" : "none";
      });
      expect(scroller, "Today is taller than the screen, so there is something to scroll").not.toBe("none");
      let seenFab = false;
      for (let y = 0, last = -1; y < 20000; y += 40) {
        const pos = await page.evaluate((y) => {
          const s = (document.querySelector("[data-qa-scroller]") as HTMLElement) || document.scrollingElement!;
          s.scrollTop = y; return s.scrollTop;
        }, y);
        await page.waitForTimeout(350); // let the button finish moving in or out
        const hit = await page.evaluate(() => {
          const fab = document.getElementById("fab-log")!; const cs = getComputedStyle(fab);
          const shown = fab.classList.contains("in") && cs.visibility !== "hidden" && Number(cs.opacity) > 0.05 && cs.pointerEvents !== "none";
          if (!shown) return { shown: false, over: [] as string[] };
          const f = fab.getBoundingClientRect();
          // Page content that has scrolled under the tab bar is hidden by it, so only the part above the bar counts.
          const tabs = document.getElementById("tabs"); const barTop = tabs && !tabs.hidden ? tabs.getBoundingClientRect().top : innerHeight;
          const overlaps = (el: HTMLElement, clip: number) => { const r = el.getBoundingClientRect(); const v = getComputedStyle(el); const bottom = Math.min(r.bottom, clip);
            return r.width > 0 && r.height > 0 && v.visibility !== "hidden" && r.left < f.right && r.right > f.left && r.top < f.bottom && bottom > f.top; };
          const label = (el: HTMLElement) => (el.getAttribute("aria-label") || el.textContent || el.tagName).trim().replace(/\s+/g, " ").slice(0, 40);
          const tabHits = tabs && !tabs.hidden ? [...tabs.querySelectorAll<HTMLElement>("button, a[href], [role=tab]")].filter((el) => el !== fab && overlaps(el, innerHeight)).map((el) => `tab ${label(el)}`) : [];
          const over = [...document.querySelectorAll<HTMLElement>("#screen button, #screen a[href], #screen input, #screen select, #screen textarea, #screen [role=radio], #screen [role=button], #screen [role=switch]")]
            .filter((el) => overlaps(el, barTop))
            .map(label);
          return { shown: true, over: [...tabHits, ...over] };
        });
        seenFab ||= hit.shown;
        expect(hit.over, `at scroll ${pos}px the Log meal button covers: ${hit.over.join(", ")}`).toEqual([]);
        if (pos === last) break; last = pos;
      }
      expect(seenFab, "the button does show somewhere on Today").toBe(true);
    });
  }
});

// Home Screen widget (Goodserving 6.3, spec 08). The widget can show on a locked phone, so what the app hands
// it must never name the medicine or the person; it must follow Today and be wiped on sign-out.
test.describe("Home Screen widget", () => {
  const widget = (p: Page) => p.evaluate(() => { const w = (window as any).__qa.widget; return w ? JSON.parse(w) : null; });
  test("gets Today's protein and dose, never the medicine or the name, and is cleared on sign-out", async ({ app: page }) => {
    await signUpAndSetup(page, { name: "Maria", medication: "Zepbound" }); await dismissPaywall(page);
    await expect.poll(() => widget(page)).not.toBeNull();
    const w1 = await widget(page);
    expect(w1).toMatchObject({ v: 1, day: localDay(), proteinG: 0 });
    // Nobody who never logged a shot may read "Shot today" on their Home Screen (this test expected it until Dec 25).
    expect(w1, "no shot logged, so no dose line").toMatchObject({ doseKind: "none", lastDoseDay: null, nextDoseDay: null });
    expect(w1.proteinGoalG).toBeGreaterThan(0);
    const raw = await page.evaluate(() => (window as any).__qa.widget as string);
    expect(raw, "no medicine or person name on the widget").not.toMatch(/zepbound|tirzepatide|semaglutide|ozempic|wegovy|mounjaro|maria|@/i);
    // Logging protein updates it.
    await UI.easyLog(page, /protein shake/i).click();
    await expect.poll(async () => (await widget(page))?.proteinG).toBeGreaterThan(0);
    // A logged shot brings the dose line, one week ahead.
    await UI.logShot(page).click();
    await UI.sheet(page).getByRole("radio", { name: /^5\s*mg$/ }).click();
    await UI.saveShot(page).click();
    await expect.poll(async () => (await widget(page))?.doseKind).toBe("shot");
    const w2 = await widget(page), week = new Date(Date.parse(`${localDay()}T12:00:00Z`) + 7 * 864e5).toISOString().slice(0, 10);
    expect(w2).toMatchObject({ lastDoseDay: localDay(), nextDoseDay: week, doseLoggedToday: true });
    // The setup list offers the widget, and its sheet says how to add it.
    const cl = page.locator("#cl-widget");
    if (await cl.count()) { await cl.click(); await expect(page.locator("#sheet")).toContainText(/add the Goodserving widget/i); await page.locator("#sheet").getByRole("button", { name: /not now/i }).click(); }
    // Sign out: the widget is wiped so the next person on this phone sees nothing.
    await page.locator("#tabs").getByRole("button", { name: /^(me|you)$/i }).click();
    await UI.logOut(page).click(); // 6.6: in the Account sheet
    await expect(page.getByRole("button", { name: /get started/i })).toBeVisible();
    await expect.poll(() => page.evaluate(() => (window as any).__qa.calls.some((c: any) => c.plugin === "SatelyWidget" && c.method === "clear"))).toBe(true);
    expect(await widget(page)).toBeNull();
  });
});
