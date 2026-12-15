// 1.0.1 full-app audit (L53, his Dec 15 phone bugs): open every main sheet and every list card with real content,
// light and dark, at 375 / 393 / 440, and check the three kinds of bug he found by eye:
//  - squeezed text: a text box of a sentence or more wrapping into a thin column (under half its card or sheet),
//  - a stray divider: a list or card whose first row starts with a hairline (or an empty band above it),
//  - a floating sheet: a sheet that ends above the bottom edge with a gap, or a big empty gap inside it.
import { test, expect, signUpAndSetup, dismissPaywall, makePro, SERVER } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";
import pg from "pg";

const DB = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
const token = (p: Page) => p.evaluate(() => localStorage.getItem("CapacitorStorage.token"));
const api = async (p: Page, path: string, body?: unknown) => {
  const r = await fetch(`${SERVER}/api${path}`, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", authorization: `Bearer ${await token(p)}` }, body: body ? JSON.stringify(body) : undefined });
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
    if (t.length < 3 || /\s/.test(t) || !n.parentElement || !vis(n.parentElement) || n.parentElement.closest("#tabs, svg")) continue;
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
  // 3. floating sheet / gap inside it
  if (sheet && !sheet.hidden) {
    const p = (sheet.querySelector(".panel") as HTMLElement) || sheet;
    const r = p.getBoundingClientRect();
    if (r.height > vh * 0.78 && (Math.abs(vh - r.bottom) > 2 || r.width < innerWidth - 2)) out.push(`tall sheet (${Math.round(r.height)} px) does not dock: bottom ${Math.round(r.bottom)} of ${vh}, width ${Math.round(r.width)}`);
    if (vh - r.bottom > 40) out.push(`sheet ends ${Math.round(vh - r.bottom)} px above the bottom edge`);
    const kids = [...p.children].filter(vis).map((k) => k.getBoundingClientRect()).sort((a, b) => a.top - b.top);
    for (let i = 1; i < kids.length; i++) { const g = kids[i].top - kids[i - 1].bottom; if (g > 120) out.push(`gap of ${Math.round(g)} px inside the sheet`); }
  }
  return out;
});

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
  await api(page, "/logs", { day: daysAgo(2), kind: "shot", label: "Zepbound 5 mg", amount: 5 });
  await api(page, "/coach", { day: daysAgo(0), message: "What should I eat tonight?", history: [] });
  const c = new pg.Client({ connectionString: DB }); await c.connect();
  await c.query(`insert into insights (user_id, week_start, body) values ($1, current_date - 6, $2) on conflict do nothing`,
    [u.id, JSON.stringify({ headline: "A steady week with two strong protein days", win: "On Tuesday you logged 4 meals and 112 g of protein, your best day so far.", watch: "Fiber stayed under 15 g on 5 of 7 days, which can slow things down on a GLP-1.", focus: "Add one high-fiber food at lunch, like beans or berries." })]);
  await c.end();
  void t;
}

for (const width of [375, 393, 440]) for (const scheme of ["light", "dark"] as const) {
  test(`every sheet and list card with real content: ${width} ${scheme}`, async ({ app: page }) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width, height: width === 375 ? 667 : width === 393 ? 852 : 956 });
    await page.emulateMedia({ colorScheme: scheme });
    await signUpAndSetup(page); await dismissPaywall(page); await makePro(page);
    await seed(page); await page.reload(); await expect(UI.tabToday(page)).toBeVisible();
    const found: Record<string, string[]> = {}; const opened: string[] = [];
    const look = async (label: string) => { await page.waitForTimeout(450); const r = await audit(page); if (r.length) found[label] = [...new Set(r)].slice(0, 6); };
    const open = async (label: string, how: () => Promise<unknown>) => {
      try { await how(); await expect(page.locator("#sheet")).toBeVisible({ timeout: 4000 }); await look(label); opened.push(label); }
      catch (e) { found[label] = [`could not open: ${String(e).split("\n")[0].slice(0, 80)}`]; }
      await closeAny(page);
    };
    const sc = page.locator("#screen");
    // Today
    await look("Today");
    await open("Today > Log meal", () => UI.addMeal(page).click());
    await open("Today > Photo meal result", async () => { await UI.addMeal(page).click(); await UI.takePhoto(page).click(); if (await page.locator("#aiyes").isVisible().catch(() => false)) await page.locator("#aiyes").click(); await expect(page.locator("#sheet")).toContainText(/salmon/i, { timeout: 15000 }); });
    await open("Today > Easy protein amount", () => sc.getByRole("button", { name: /protein shake/i }).first().click());
    await open("Today > Edit a meal", () => sc.getByRole("button", { name: /^edit/i }).first().click());
    await open("Today > Log shot", () => sc.locator("#shot").click());
    await open("Today > Strength", () => sc.locator("#strength").click());
    await open("Today > Weigh in", () => sc.locator("#weigh").click());
    await open("Today > Ideas", () => sc.locator("#ideas").click());
    if (await sc.locator("#cl-widget").isVisible().catch(() => false)) await open("Today > Widget", () => sc.locator("#cl-widget").click());
    // Coach (a real reply in the chat)
    await page.locator('[data-tab="coach"]').first().click(); await look("Coach");
    // Progress
    await UI.tabProgress(page).click(); await look("Progress");
    await open("Progress > Weigh in", () => sc.locator("#weigh").click());
    await open("Progress > Add a photo", () => sc.locator("#addph").click());
    await open("Progress > Doctor summary", () => sc.locator("#doc").click());
    // You
    await UI.tabMe(page).click(); await look("You");
    for (const [id, label] of [["plan", "Edit plan"], ["prefs", "Food preferences"], ["notes", "Monday notes"], ["rem", "Reminders"], ["hk", "Apple Health"], ["ai", "AI and privacy"], ["acct", "Account"], ["help", "Help and feedback"]])
      if (await sc.locator(`#${id}`).isVisible().catch(() => false)) await open(`You > ${label}`, () => sc.locator(`#${id}`).click());
    // Monday notes: open the note itself when it is a list
    await open("You > Monday notes > the note", async () => { await sc.locator("#notes").click(); const n = page.locator("#sheet").getByRole("button").filter({ hasText: /steady week/i }).first(); if (await n.isVisible().catch(() => false)) await n.click(); });
    console.log(`OPENED ${width} ${scheme}: ${opened.join(" | ")}`);
    console.log(`AUDIT ${width} ${scheme}`, JSON.stringify(found, null, 1));
    expect(found, `layout audit ${width} ${scheme}`).toEqual({});
  });
}

test("the paywall and the free limit sheets (free account)", async ({ app: page }) => {
  for (const [w, h] of [[375, 667], [393, 852], [440, 956]]) {
    await page.setViewportSize({ width: w, height: h });
    if (w === 375) await signUpAndSetup(page);
    else { await page.reload(); await expect(UI.tabToday(page)).toBeVisible(); await page.locator("#screen").getByRole("button", { name: /see pro/i }).first().click(); }
    if (w === 375) await page.locator("#sheet").getByRole("button", { name: /^continue$/i }).click();
    await expect(page.locator("#sheet")).toBeVisible(); await page.waitForTimeout(450);
    const r = await audit(page);
    expect(r, `paywall ${w}`).toEqual([]);
    await closeAny(page);
  }
});
