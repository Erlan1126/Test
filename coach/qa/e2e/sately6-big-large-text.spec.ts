// QA: the account pages at the largest text and for a screen reader, and four meals under the ring on every width.
import { test, expect, signUpAndSetup, dismissPaywall, PASSWORD, SERVER } from "./fixtures";
import { UI } from "./ui";
import { a11yIssues } from "./audit";
import type { Page } from "@playwright/test";
import pg from "pg";
const DB = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
const big = async (page: Page, px: number) => { await page.addStyleTag({ content: `html{font-size:${px}px !important}` }); await page.evaluate(() => dispatchEvent(new Event("resize"))); };
const settled = (page: Page) => page.waitForTimeout(700);
const shot = async (page: Page, n: string) => { if (process.env.QA_SHOTS) await page.screenshot({ path: `${process.env.QA_SHOTS}/${n}.png` }); };
/** Words cut with "…", words on top of other words, words past the edge, and words in a column too thin to read. */
const words = (page: Page) => page.evaluate(() => {
  const p = document.querySelector("#sheet .panel")!, out: string[] = [], boxes: { t: string; r: DOMRect; e: Element }[] = [];
  const w = document.createTreeWalker(p, NodeFilter.SHOW_TEXT), edge = p.getBoundingClientRect();
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = n.textContent!.trim(), e = n.parentElement!; if (!t || !e.getClientRects().length || getComputedStyle(e).visibility === "hidden" || e.closest("svg")) continue;
    const g = document.createRange(); g.selectNodeContents(n); const r = g.getBoundingClientRect(); for (const l of g.getClientRects()) boxes.push({ t: t.slice(0, 24), r: l, e }); // line by line
    if (getComputedStyle(e).textOverflow === "ellipsis" && e.scrollWidth > e.clientWidth + 1) out.push(`cut: ${t.slice(0, 24)}`);
    if (r.right > edge.right + 1 || r.left < edge.left - 1) out.push(`past the edge: ${t.slice(0, 24)}`);
    if (t.length > 12 && r.width < 120) out.push(`thin: ${t.slice(0, 24)} ${Math.round(r.width)} px`);
  }
  boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => { const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top); if (a.e.closest("p") !== b.e.closest("p") || !a.e.closest("p") ? x > 3 && y > 6 : false) out.push(`on top of each other: ${a.t} / ${b.t}`); }));
  if (p.scrollWidth > p.clientWidth + 1) out.push("the pop-up scrolls sideways"); return out;
});

for (const scheme of ["light", "dark"] as const) for (const px of [28, 40, 53]) test(`account pages can be read at ${px} px, ${scheme}`, async ({ app: page }) => {
  await page.setViewportSize({ width: 375, height: 667 }); await page.emulateMedia({ colorScheme: scheme });
  const address = await signUpAndSetup(page); await dismissPaywall(page); await big(page, px); const bad: string[] = [];
  const look = async (n: string) => { await settled(page); await shot(page, `lt-${px}-${scheme}-${n}`); bad.push(...(await words(page)).map((x) => `${n}: ${x}`)); };
  const reach = async (sel: string) => { const b = page.locator(sel); await b.scrollIntoViewIfNeeded(); await expect(b).toBeInViewport({ ratio: 0.6 }); };
  const again = async () => { await UI.closeSheet(page).click(); await settled(page); await page.locator("#screen #acct").click(); await settled(page); };
  await UI.tabMe(page).click(); await page.locator("#screen #acct").click(); await look("account");
  await page.locator("#c-name").click(); await look("name"); await reach("#c-go"); await again();
  await page.locator("#c-pass").click(); await look("password"); await reach("#c-go"); await page.locator("#c-now").fill("wrong-one"); await page.locator("#c-pw").fill("new-password-1"); await page.locator("#c-go").click(); await expect(page.locator("#c-err")).not.toBeEmpty(); await look("password-wrong"); await again();
  await page.locator("#c-mail").click(); await look("email"); await reach("#c-go"); await page.locator("#c-new").fill(`n${address}`); await page.locator("#c-now").fill(PASSWORD); await page.locator("#c-go").click(); await expect(page.locator("#c-code")).toBeVisible(); await look("code"); await reach("#c-go");
  expect(bad).toEqual([]);
});

test("screen reader: every account field and button has a name, errors are tied to their field, and focus comes back", async ({ app: page }) => {
  const address = await signUpAndSetup(page); await dismissPaywall(page); const P = page.locator("#sheet .panel");
  const clean = async (n: string) => { await settled(page); expect(await a11yIssues(page), n).toEqual([]); };
  /** Tab from the top of the pop-up: it must reach these in this order and never leave the pop-up. */
  const order = async (ids: string[]) => {
    await page.evaluate(() => { const h = document.querySelector<HTMLElement>("#sheet .panel h1")!; h.tabIndex = -1; h.focus(); }); const got: string[] = [];
    for (let i = 0; i < 12; i++) { await page.keyboard.press("Tab"); const f = await page.evaluate(() => { const e = document.activeElement!; return { id: e.id, inside: e === document.body || !!e.closest("#sheet") }; }); expect(f.inside, `focus left the pop-up after ${got.join()}`).toBe(true); got.push(f.id); }
    expect(got.filter((x, i) => ids.includes(x) && got.indexOf(x) === i)).toEqual(ids);
  };
  await UI.tabMe(page).click(); await page.locator("#screen #acct").click(); await clean("account"); await expect(P.getByRole("button", { name: new RegExp(`^email.*${address}.*change`, "i") })).toBeVisible();
  await page.locator("#c-pass").click(); await clean("password"); await expect(P.getByRole("heading", { name: "Change your password" })).toBeVisible();
  await expect(P.getByLabel("Current password")).toBeVisible(); await expect(P.getByLabel("New password")).toHaveAccessibleDescription("At least 8 characters."); await order(["c-now", "c-pw", "c-go", "c-forgot"]);
  await page.locator("#c-now").fill("wrong-one"); await page.locator("#c-pw").fill("new-password-1"); await page.locator("#c-go").click();
  await expect(P.getByRole("alert")).toHaveText("That password is wrong."); await expect(page.locator("#c-now")).toBeFocused(); await expect(page.locator("#c-now")).toHaveAttribute("aria-invalid", "true"); await expect(page.locator("#c-now")).toHaveAttribute("aria-errormessage", "c-err"); await clean("password wrong");
  await UI.closeSheet(page).click(); await settled(page); await expect(page.locator("#screen #acct")).toBeFocused(); await page.locator("#screen #acct").click(); await settled(page);
  await page.locator("#c-mail").click(); await clean("email"); await expect(P.getByLabel("New email")).toBeVisible(); await order(["c-new", "c-now", "c-go", "c-forgot"]);
  await page.locator("#c-new").fill(`n${address}`); await page.locator("#c-now").fill(PASSWORD); await page.locator("#c-go").click(); await expect(P.getByRole("textbox", { name: "Code" })).toBeVisible(); await clean("code");
});

for (const [width, height, px] of [[320, 568, 0], [360, 780, 0], [375, 667, 0], [393, 852, 0], [440, 956, 0], [320, 568, 53], [375, 667, 53]] as const) test(`four meals under the ring stay inside the card: ${width} wide${px ? `, ${px} px text` : ""}`, async ({ app: page }) => {
  await page.setViewportSize({ width, height }); await signUpAndSetup(page); await dismissPaywall(page);
  // Four real meals at 8, 12, 4 and 7 o'clock, New York time, each with three-digit grams.
  const token = await page.evaluate(() => localStorage.getItem("CapacitorStorage.token")), me = await (await fetch(`${SERVER}/api/me`, { headers: { authorization: `Bearer ${token}` } })).json();
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date()), c = new pg.Client({ connectionString: DB }); await c.connect();
  for (const [h, g] of [[8, 104], [12, 118], [16, 101], [19, 126]]) await c.query("insert into meals (user_id, day, name, protein_g, fiber_g, calories, tip, source, eaten_at) values ($1, $2, 'Test plate', $3, 3, 300, '', 'quick', $4::timestamp at time zone 'America/New_York')", [me.id, day, g, `${day} ${h}:00`]);
  await c.end();
  if (px) await page.addInitScript((p) => addEventListener("DOMContentLoaded", () => { const s = document.createElement("style"); s.textContent = `html{font-size:${p}px !important}`; document.head.append(s); dispatchEvent(new Event("resize")); }), px);
  await page.reload(); await expect(page.locator("#meals")).toBeVisible(); await settled(page);
  const done = page.locator("#sheet").getByRole("button", { name: "Done" }); if (await done.isVisible()) { await done.click(); await settled(page); }
  await expect(page.locator(".ring-legend span")).toHaveCount(4); await expect(page.locator(".ring-legend")).toContainText(/Breakfast 104 g.*Lunch 118 g.*Snack 101 g.*Dinner 126 g/); await settled(page);
  await shot(page, `four-${width}-${px}`);
  const m = await page.evaluate(() => { const l = document.querySelector(".ring-legend")!, ring = l.closest(".ring")!, card = l.closest(".card, .hero, section") || ring.parentElement!, c = card.getBoundingClientRect(), s = [...l.querySelectorAll("span")].map((e) => e.getBoundingClientRect()), next = ring.nextElementSibling?.getBoundingClientRect();
    return { card: card.className, over: s.filter((r) => r.left < c.left + 8 || r.right > c.right - 8 || r.bottom > c.bottom).length, hits: s.filter((a, i) => s.some((b, j) => j > i && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)).length, onNext: next && next.height ? s.some((r) => r.bottom > next.top + 1) : false }; });
  expect(m).toMatchObject({ over: 0, hits: 0, onNext: false });
});
