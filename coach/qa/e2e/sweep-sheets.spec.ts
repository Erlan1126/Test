// 1.0.1 full-app audit (L53, his Dec 15 phone bugs): open every main sheet and every list card with real content,
// light and dark, at 375 / 393 / 440, and check the three kinds of bug he found by eye:
//  - squeezed text: a text box of a sentence or more wrapping into a thin column (under half its card or sheet),
//  - a stray divider: a list or card whose first row starts with a hairline (or an empty band above it),
//  - a floating sheet: a sheet that ends above the bottom edge with a gap, or a big empty gap inside it.
// Full-app UI audit U1-U15 (Dec 15): every openSheet() the app has (39 functions) and every tab, light and dark,
// 375 and 440 (+393), plus big text (53 px), and two more checks: nothing wider than the screen, and no wrapped
// text box narrower than 120 px. Only the four loading states (sending a meal, barcode lookup, ideas and food
// preferences while they load) are not audited: they last a moment and hold one line of text.
import { test, expect, signUpAndSetup, dismissPaywall, makePro, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";
import pg from "pg";

const DB = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
const token = (p: Page) => p.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const api = async (p: Page, path: string, body?: unknown, method?: string) => {
  const r = await fetch(`${SERVER}/api${path}`, { method: method || (body ? "POST" : "GET"), headers: { "content-type": "application/json", authorization: `Bearer ${await token(p)}` }, body: body ? JSON.stringify(body) : undefined });
  return r.json().catch(() => ({}));
};
const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const daysAgo = (n: number) => ymd(new Date(Date.now() - n * 864e5));

/** The three checks, run on the screen and on the open sheet. */
const audit = (page: Page) => page.evaluate(() => {
  const out: string[] = [];
  const vh = innerHeight;
  const vis = (e: Element) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
  const sheet = document.getElementById("sheet");
  const root = sheet && !sheet.hidden ? sheet.querySelector(".panel") || sheet : document.getElementById("screen")!;
  const name = (e: Element) => `${e.tagName.toLowerCase()}${e.id ? "#" + e.id : ""}${typeof e.className === "string" && e.className.trim() ? "." + e.className.trim().split(/\s+/)[0] : ""}`;
  // 1. squeezed text
  root.querySelectorAll<HTMLElement>("p, dd, dt, span, li, b, small, h1, h2, h3, div").forEach((e) => {
    if (!vis(e) || e.closest("#tabs, .chips, .stats, .ring, svg, .bars, .chart, .week")) return;
    const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
    if (own.length < 20) return;
    const r = e.getBoundingClientRect(), lh = parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.3;
    if (r.height < lh * 2.6) return; // one or two lines is fine
    const box = (e.closest(".card, .panel, section, .line, li") as HTMLElement) || root;
    const bw = box.getBoundingClientRect().width;
    if (box !== e && r.width < bw * 0.5) out.push(`squeezed text: ${name(e)} "${own.slice(0, 28)}" is ${Math.round(r.width)} px in a ${Math.round(bw)} px ${name(box)}`);
  });
  // 1b. a word broken across lines ("Watch" one letter per line)
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const t = (n.textContent || "").trim();
    if (t.length < 3 || /\s|@|:\/\//.test(t) || !n.parentElement || !vis(n.parentElement) || n.parentElement.closest("#tabs, svg")) continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    if (new Set([...rg.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size > 1) out.push(`word broken across lines: "${t.slice(0, 20)}" in ${name(n.parentElement)}`);
  }
  // 2. stray first divider / empty band
  root.querySelectorAll<HTMLElement>(".list, .y-list, ul, ol, dl, .card").forEach((c) => {
    if (!vis(c)) return;
    const cs = getComputedStyle(c);
    const row = (cs.display.includes("flex") && !cs.flexDirection.startsWith("column")) || (cs.display.includes("grid") && cs.gridTemplateColumns.split(" ").length > 1);
    const first = [...c.children].find((k) => vis(k)) as HTMLElement | undefined;
    if (!first) return;
    const bt = parseFloat(getComputedStyle(first).borderTopWidth);
    if (bt > 0 && getComputedStyle(first).borderTopStyle !== "none") out.push(`first row has a divider: ${name(c)} > ${name(first)} "${(first.textContent || "").trim().slice(0, 24)}"`);
    const band = first.getBoundingClientRect().top - c.getBoundingClientRect().top - parseFloat(getComputedStyle(c).paddingTop) - parseFloat(getComputedStyle(c).borderTopWidth);
    if (!row && band > 14) out.push(`empty band above the first row: ${name(c)} > ${name(first)} "${(first.textContent || "").trim().slice(0, 24)}" (${Math.round(band)} px)`);
  });
  // 4. wider than the screen (a row that scrolls sideways on purpose clips its children, which is fine)
  root.querySelectorAll<HTMLElement>("*").forEach((e) => {
    const b = e.getBoundingClientRect();
    if (b.width < 3 || !b.height || e.closest("#tabs, svg") || !vis(e)) return;
    for (let q = e.parentElement; q && q !== root.parentElement; q = q.parentElement) { const o = getComputedStyle(q).overflowX; if (o === "auto" || o === "scroll" || o === "hidden" || o === "clip") return; }
    if (b.right > innerWidth + 1 || b.left < -1) {
      const par = e.parentElement!.getBoundingClientRect();
      if (!(par.right > innerWidth + 1 || par.left < -1)) out.push(`wider than the screen: ${name(e)} "${(e.textContent || e.getAttribute("aria-label") || "").trim().slice(0, 24)}" by ${Math.round(Math.max(b.right - innerWidth, -b.left))} px`);
    }
  });
  // 5. a wrapped text box narrower than 120 px (the "Watch" and weekday bugs)
  root.querySelectorAll<HTMLElement>("p, dd, dt, span, li, b, small, h1, h2, h3, label, button, div").forEach((e) => {
    if (!vis(e) || e.closest("#tabs, svg, .scroller, .thumbs, .bars, .bars-x, .ring")) return;
    const own = [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join("").trim();
    if (own.length < 12) return;
    const r = e.getBoundingClientRect();
    if (r.width >= 120) return;
    // Count the lines of the element's own text (a label with a <small> line under it is not wrapping).
    const tops = new Set<number>();
    for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent!.trim()) { const rg = document.createRange(); rg.selectNodeContents(n); for (const x of rg.getClientRects()) if (x.width > 0) tops.add(Math.round(x.top)); }
    if (tops.size > 1) out.push(`narrow text box: ${name(e)} "${own.slice(0, 28)}" wraps in ${Math.round(r.width)} px`);
  });
  // 3. floating sheet / gap inside it
  if (sheet && !sheet.hidden) {
    const p = (sheet.querySelector(".panel") as HTMLElement) || sheet;
    const r = p.getBoundingClientRect();
    if (r.height > vh * 0.78 && (Math.abs(vh - r.bottom) > 2 || r.width < innerWidth - 2)) out.push(`tall sheet (${Math.round(r.height)} px) does not dock: bottom ${Math.round(r.bottom)} of ${vh}, width ${Math.round(r.width)}`);
    if (vh - r.bottom > 40) out.push(`sheet ends ${Math.round(vh - r.bottom)} px above the bottom edge`);
    const kids = [...p.children].filter((k) => vis(k) && !/sticky|fixed/.test(getComputedStyle(k).position)).map((k) => k.getBoundingClientRect()).sort((a, b) => a.top - b.top);
    for (let i = 1; i < kids.length; i++) { const g = kids[i].top - kids[i - 1].bottom; if (g > 120) out.push(`gap of ${Math.round(g)} px inside the sheet`); }
  }
  return out;
});

/** Wait for the sheet's slide-in (and any other finite animation) to end before measuring. */
const settle = async (page: Page) => {
  await page.waitForTimeout(200);
  await page.evaluate(() => Promise.race([Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null))), new Promise((r) => setTimeout(r, 2000))]));
  await page.waitForTimeout(100);
};

async function closeAny(page: Page) {
  const s = page.locator("#sheet");
  if (await s.isHidden()) return;
  await page.keyboard.press("Escape");
  await page.waitForTimeout(150);
  const discard = s.getByRole("button", { name: /discard/i });
  if (await discard.isVisible().catch(() => false)) await discard.click();
  await expect(s).toBeHidden({ timeout: 4000 }).catch(async () => { await page.evaluate(() => { const x = document.getElementById("sheet")!; x.hidden = true; x.innerHTML = ""; document.querySelectorAll("[inert]").forEach((e) => ((e as HTMLElement).inert = false)); }); });
}

async function seed(page: Page) {
  const t = await token(page);
  const u = await api(page, "/me");
  for (let i = 0; i < 21; i += 3) await api(page, "/logs", { day: daysAgo(i), kind: "weight", amount: 212 - i * 0.6 });
  for (let i = 0; i < 4; i++) await api(page, "/meals", { day: daysAgo(i), quick: { name: i ? `Grilled chicken salad with avocado and lemon` : "Greek yogurt with berries and a spoon of granola", protein_g: 28 + i, fiber_g: 6, calories: 420 } });
  await api(page, "/logs", { day: daysAgo(2), kind: "shot", label: "5 mg · Left belly", amount: 0 });
  await api(page, "/meals", { day: daysAgo(1), quick: { name: "Steak, eggs and a protein shake", protein_g: 190, fiber_g: 4, calories: 1100 } }); // a goal day for Share my week
  await api(page, "/coach", { day: daysAgo(0), message: "What should I eat tonight?", history: [] });
  const c = new pg.Client({ connectionString: DB }); await c.connect();
  await c.query(`insert into insights (user_id, week_start, body) values ($1, current_date - 6, $2) on conflict do nothing`,
    [u.id, JSON.stringify({ headline: "A steady week with two strong protein days", win: "On Tuesday you logged 4 meals and 112 g of protein, your best day so far.", watch: "Fiber stayed under 15 g on 5 of 7 days, which can slow things down on a GLP-1.", focus: "Add one high-fiber food at lunch, like beans or berries." })]);
  await c.end();
  void t;
}

const RUNS: [number, "light" | "dark", number][] = [[375, "light", 0], [375, "dark", 0], [393, "light", 0], [440, "light", 0], [440, "dark", 0], [375, "light", 53], [375, "dark", 53]];
const H: Record<number, number> = { 375: 667, 393: 852, 440: 956 };
const setPrefs = (page: Page, patch: Record<string, unknown>) => page.evaluate((x) => {
  const k = `CapacitorStorage.prefs:${localStorage.getItem("CapacitorStorage.uid")}`;
  localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) || "{}"), ...x }));
}, patch);

for (const [width, scheme, big] of RUNS) {
  test(`every sheet and tab with real content: ${width} ${scheme}${big ? ` big text ${big} px` : ""}`, async ({ app: page }) => {
    test.setTimeout(420_000);
    await page.setViewportSize({ width, height: H[width] });
    await page.emulateMedia({ colorScheme: scheme });
    if (big) await page.addInitScript((px) => {
      const add = () => { const st = document.createElement("style"); st.textContent = `html{font-size:${px}px !important}`; document.head.appendChild(st); dispatchEvent(new Event("resize")); };
      if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add); else add();
    }, big);
    await signUpAndSetup(page); await dismissPaywall(page); await makePro(page);
    await seed(page); await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
    const found: Record<string, string[]> = {}; const opened: string[] = [];
    const t0 = Date.now();
    const look = async (label: string) => { await settle(page); if (process.env.QA_SWEEP_DEBUG) console.log(`${((Date.now() - t0) / 1000).toFixed(1)}s ${label}`); const r = await audit(page); if (r.length) found[label] = [...new Set(r)].slice(0, 6); };
    const open = async (label: string, how: () => Promise<unknown>) => {
      try { await how(); await expect(page.locator("#sheet")).toBeVisible({ timeout: 4000 }); await look(label); opened.push(label); }
      catch (e) { found[label] = [`could not open: ${String(e).split("\n")[0].slice(0, 80)}`]; }
      await closeAny(page);
    };
    const sc = page.locator("#screen"), sh = page.locator("#sheet");
    page.setDefaultTimeout(6000); // a missing button is a finding, not a hang
    const barcode = (code: string) => page.evaluate((c) => { (window as any).__qa.barcode = c; }, code);
    const tab = async (t: "today" | "coach" | "progress" | "me") => { await closeAny(page); await page.locator(`[data-tab="${t === "me" ? "settings" : t}"]`).first().click().catch(async () => (t === "me" ? UI.tabMe(page) : t === "progress" ? UI.tabProgress(page) : UI.tabToday(page)).click()); await page.waitForTimeout(300); };
    // ---- Today
    await look("Today");
    await open("Today > Log meal", () => UI.addMeal(page).click());
    await open("Today > AI consent", async () => { await UI.addMeal(page).click(); await UI.takePhoto(page).click(); await expect(sh.locator("#aiyes")).toBeVisible(); });
    await open("Today > Photo meal result", async () => { await UI.addMeal(page).click(); await UI.takePhoto(page).click(); if (await sh.locator("#aiyes").isVisible().catch(() => false)) await sh.locator("#aiyes").click(); await expect(sh).toContainText(/salmon/i, { timeout: 15000 }); });
    await open("Today > Enter numbers", async () => { await UI.addMeal(page).click(); await sh.locator("#num").click(); await expect(sh.locator("#nf")).toBeVisible(); });
    await barcode("0000000000024");
    await open("Today > Barcode result", async () => { await UI.addMeal(page).click(); await UI.scanBarcode(page).click(); await expect(sh).toContainText(/peanut/i, { timeout: 8000 }); });
    await barcode("0000000000099");
    await open("Today > Barcode not found", async () => { await UI.addMeal(page).click(); await UI.scanBarcode(page).click(); await expect(sh.locator("#typeit")).toBeVisible({ timeout: 8000 }); });
    await open("Today > Describe your meal", async () => { await UI.addMeal(page).click(); await UI.scanBarcode(page).click(); await sh.locator("#typeit").click({ timeout: 8000 }); await expect(sh.locator("#desc")).toBeVisible(); });
    await open("Today > Easy protein amount", () => sc.getByRole("button", { name: /protein shake/i }).first().click());
    await open("Today > Edit a meal", () => sc.getByRole("button", { name: /^edit/i }).first().click());
    await open("Today > Log shot", () => sc.locator("#shot").click());
    await open("Today > Strength", () => sc.locator("#strength").click());
    await open("Today > Strength > Guided session", async () => { await sc.locator("#strength").click(); await sh.locator("#s-guide").click(); await expect(sh.locator(".pl")).toBeVisible(); });
    await open("Today > Weigh in", () => sc.locator("#weigh").click());
    await open("Today > Ideas", async () => { await sc.locator("#ideas").click(); await expect(sh.locator(".idea").first()).toBeVisible({ timeout: 10000 }); });
    if (await sc.locator("#cl-widget").isVisible().catch(() => false)) await open("Today > Widget", () => sc.locator("#cl-widget").click());
    // ---- Coach (a real reply in the chat)
    await tab("coach"); await look("Coach");
    // ---- Progress
    await tab("progress"); await look("Progress");
    await open("Progress > Weigh in", () => sc.locator("#weigh").click());
    await open("Progress > Add a photo", () => sc.locator("#addph").click());
    for (let i = 0; i < 2; i++) { await sc.locator("#addph").click(); await sh.locator("#cam").click(); await expect(sh).toBeHidden({ timeout: 6000 }).catch(() => closeAny(page)); await page.waitForTimeout(400); }
    await open("Progress > A photo", () => sc.locator("[data-ph]").first().click());
    await open("Progress > Before and now", () => sc.locator("#cmp").click());
    await open("Progress > Doctor summary", () => sc.locator("#doc").click());
    await open("Progress > Share my week", () => sc.locator("#share-week").click());
    await open("Progress > How levels work", () => sc.locator("#howlv").click());
    // ---- You
    await tab("me"); await look("You");
    for (const [id, label] of [["plan", "Edit plan"], ["prefs", "Food preferences"], ["notes", "Monday notes"], ["rem", "Reminders"], ["hk", "Apple Health"], ["ai", "AI and privacy"], ["acct", "Account"], ["help", "Help and feedback"]])
      await open(`You > ${label}`, () => sc.locator(`#${id}`).click());
    await open("You > Edit plan > How protein is picked", async () => { await sc.locator("#plan").click(); await sh.locator("#how").click(); await expect(sh).toContainText(/picks your protein/i); });
    await open("You > Edit plan > Dose schedule", async () => { await sc.locator("#plan").click(); await sh.locator("#sched").click(); await expect(sh).toContainText(/dose schedule/i); });
    await open("You > Food preferences > Clear?", async () => { await sc.locator("#prefs").click(); await sh.locator("#cm-clear").click({ timeout: 8000 }); await expect(sh.locator("#cm-yes")).toBeVisible(); });
    await open("You > Monday notes > the note", async () => { await sc.locator("#notes").click(); const n = sh.getByRole("button").filter({ hasText: /steady week/i }).first(); if (await n.isVisible().catch(() => false)) await n.click(); });
    await open("You > Account > Delete?", async () => { await sc.locator("#acct").click(); await sh.locator("#delete").click(); await expect(sh).toContainText(/delete your account\?/i); });
    await open("You > Help > Send feedback", async () => { await sc.locator("#help").click(); await sh.locator("#feedback").click(); await expect(sh).toContainText(/send feedback/i); });
    // ---- Keep it off (goal reached) and a counted strength session
    await api(page, "/logs", { day: daysAgo(0), kind: "strength", label: "Weights", amount: 30 });
    { const me = await api(page, "/me"); await api(page, "/me", { name: me.name, medication: me.medication, proteinGoal: me.proteinGoal, fiberGoal: me.fiberGoal, waterGoal: me.waterGoal, goalWeight: 215 }, "PUT"); }
    await setPrefs(page, { goalWeight: 215, pendingMilestone: null, surveyFrom: Date.now(), surveyDone: true, milestoneDay: daysAgo(0) });
    await page.reload(); await expect(UI.tabToday(page)).toBeVisible(); await closeAny(page);
    await look("Today (goal reached)");
    await open("Today > Keep it off", () => sc.locator("#keep").click());
    await open("Today > Strength done", async () => { await sc.locator("#strength").click(); await expect(sh).toContainText(/strength done/i); });
    await tab("progress"); await look("Progress (goal reached)");
    await open("Progress > Keep-it-off range", () => sc.locator("#range").click());
    await open("Progress > Keep-it-off plan", () => sc.locator("#plan").click());
    // ---- Sheets the app opens on its own: a milestone, then the day-3 survey
    await tab("today");
    await setPrefs(page, { pendingMilestone: "streak-3", milestoneDay: null });
    await open("Milestone", async () => { await page.reload(); await expect(sh).toContainText(/3-day streak/i, { timeout: 12000 }); });
    await setPrefs(page, { pendingMilestone: null, surveyFrom: Date.now() - 4 * 864e5, surveyDone: false });
    await open("Day-3 survey", async () => { await page.reload(); await expect(sh).toContainText(/three days in/i, { timeout: 12000 }); });
    console.log(`OPENED ${opened.length} ${width} ${scheme} ${big}: ${opened.join(" | ")}`);
    console.log(`AUDIT ${width} ${scheme} ${big}`, JSON.stringify(found, null, 1));
    expect(found, `layout audit ${width} ${scheme} ${big}`).toEqual({});
  });
}

test("signed out: sign in, Forgot password and the code sheet", async ({ app: page }) => {
  for (const [w, scheme] of [[375, "light"], [440, "dark"]] as const) {
    await page.setViewportSize({ width: w, height: H[w] }); await page.emulateMedia({ colorScheme: scheme });
    await page.goto("/"); await UI.haveAccount(page).click(); await settle(page);
    expect(await audit(page), `sign in ${w}`).toEqual([]);
    await UI.emailField(page).fill(`nobody-${Date.now()}@example.com`);
    await page.getByRole("button", { name: /forgot password/i }).click(); await expect(page.locator("#sheet")).toBeVisible(); await settle(page);
    expect(await audit(page), `reset ${w}`).toEqual([]);
    await page.locator("#sheet").getByRole("button", { name: /send code/i }).click(); await expect(page.locator("#sheet")).toContainText(/check your email/i); await settle(page);
    expect(await audit(page), `code ${w}`).toEqual([]);
    await closeAny(page);
  }
});

test("the paywall and the free limit sheets (free account)", async ({ app: page }) => {
  for (const [w, h] of [[375, 667], [393, 852], [440, 956]]) {
    await page.setViewportSize({ width: w, height: h });
    if (w === 375) await signUpAndSetup(page);
    else { await page.reload(); await expect(UI.tabToday(page)).toBeVisible(); await page.locator("#screen").getByRole("button", { name: /see pro/i }).first().click(); }
    if (w === 375) { await expect(page.locator("#sheet")).toContainText(/your plan is ready/i); await settle(page); expect(await audit(page), "your plan is ready").toEqual([]); await page.locator("#sheet").getByRole("button", { name: /^continue$/i }).click(); }
    await expect(page.locator("#sheet")).toBeVisible(); await settle(page);
    const r = await audit(page);
    expect(r, `paywall ${w}`).toEqual([]);
    await closeAny(page);
  }
});
