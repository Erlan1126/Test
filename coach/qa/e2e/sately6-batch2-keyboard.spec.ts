// His simulator note (Dec 19): in Coach "once I pull the keyboard up, I'm not able to put it down. No way whatsoever.
// The only way I can do is closing the app". A tap outside the field, or a drag or scroll that starts outside it,
// now puts the keyboard away on every screen. Buttons keep working with the keyboard up.
import { test, expect, signUpAndSetup, dismissPaywall } from "./fixtures";
import { UI } from "./ui";
import type { Page } from "@playwright/test";

const focused = (page: Page) => page.evaluate(() => document.activeElement?.id || "");
const hides = (page: Page) => page.evaluate(() => (window as any).__qa.calls.filter((c: any) => c.plugin === "Keyboard" && c.method === "hide").length);
/** A finger drag as the phone reports it: touchstart on `sel`, then one move `dy` px away. */
const drag = (page: Page, sel: string, dy: number) => page.evaluate(([s, d]) => {
  const el = document.querySelector(s as string)!, r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + Math.min(20, r.height / 2);
  const fire = (type: string, yy: number) => { const e = new Event(type, { bubbles: true }); Object.defineProperty(e, "touches", { value: [{ clientX: x, clientY: yy }] }); el.dispatchEvent(e); };
  fire("touchstart", y); fire("touchmove", y + (d as number));
}, [sel, dy] as const);
async function coachTyping(page: Page) {
  await page.locator('#tabs [data-tab="coach"]').click();
  await page.locator("#cmsg").focus();
  await page.evaluate(() => (window as any).__qa.keyboardShow(336));
  await expect(page.locator("html")).toHaveClass(/kb-coach/);
}

test("Coach: a tap outside the message box puts the keyboard away and the tab bar comes back", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await coachTyping(page);
  await page.locator(".coach-top h1").click();
  expect(await focused(page)).not.toBe("cmsg");
  expect(await hides(page)).toBeGreaterThan(0);
  await expect(page.locator("html")).not.toHaveClass(/kb-coach/);
  await expect(page.locator("#tabs")).toBeVisible();
  await expect(page.locator("#cmsg")).toHaveAttribute("enterkeyhint", "send");
});

test("Coach: dragging or scrolling the chat puts the keyboard away; a small wobble and a drag inside the box do not", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await coachTyping(page);
  await drag(page, ".coach-top", 10); // a finger that barely moves is a tap, not a scroll
  expect(await focused(page)).toBe("cmsg");
  await drag(page, "#cmsg", 80); // moving the caret or selecting inside the box
  expect(await focused(page)).toBe("cmsg");
  await drag(page, ".coach-top", 60);
  expect(await focused(page)).not.toBe("cmsg");
  await expect(page.locator("html")).not.toHaveClass(/kb-coach/);
  await expect(page.locator("#tabs")).toBeVisible();
});

test("Coach: Send and the suggestions still work with the keyboard up, and the words are kept when it goes away", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await coachTyping(page);
  await page.locator("#cmsg").fill("half typed question");
  await page.locator(".coach-top h1").click();
  expect(await focused(page)).not.toBe("cmsg");
  await expect(page.locator("#cmsg")).toHaveValue("half typed question");
  await page.locator("#cmsg").focus();
  const before = await hides(page);
  await page.locator("#csend").click(); // a button does its own job: no dismissal from the tap itself
  expect(await hides(page)).toBe(before);
});

test("every other field: a tap on empty space or a drag puts the keyboard away, a tap on a button does not", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.tabProgress(page).click();
  await page.locator("#weigh").click();
  const field = UI.sheet(page).locator("input").first();
  await field.focus();
  await page.evaluate(() => (window as any).__qa.keyboardShow(300));
  await expect(page.locator("html")).toHaveAttribute("data-kb", "");
  await UI.sheet(page).locator("h1").click();
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("INPUT");
  await expect(page.locator("html")).not.toHaveAttribute("data-kb", "");
  await expect(UI.sheet(page)).toBeVisible(); // the sheet stays; only the keyboard went
  await field.focus();
  await page.evaluate(() => (window as any).__qa.keyboardShow(300));
  await drag(page, "#sheet h1", 70);
  expect(await page.evaluate(() => document.activeElement?.tagName)).not.toBe("INPUT");
});

/** What iOS really sends once a drag scrolls the page (iPhone check, Dec 24): the finger's first 20 px, then only
 *  scroll events, then touchend. `steps` are moves in px; "scroll" is a scroll event on `on`; a number of ms waits. */
const finger = (page: Page, sel: string, steps: (["move", number] | ["scroll"] | ["end"] | ["cancel"] | ["click"] | ["wait", number])[], on = "") => page.evaluate(async ([s, list, target]) => {
  const el = document.querySelector(s as string)!, r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + Math.min(20, r.height / 2);
  const fire = (type: string, yy: number | null) => { const e = new Event(type, { bubbles: true }); Object.defineProperty(e, "touches", { value: yy == null ? [] : [{ clientX: x, clientY: yy }] }); el.dispatchEvent(e); };
  fire("touchstart", y);
  for (const [what, n] of list as any[]) {
    if (what === "move") fire("touchmove", y + n);
    else if (what === "scroll") (target ? document.querySelector(target as string)! : document).dispatchEvent(new Event("scroll", { bubbles: !target })); // inside a box it does not bubble
    else if (what === "wait") await new Promise((ok) => setTimeout(ok, n));
    else if (what === "click") el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    else fire(what === "end" ? "touchend" : "touchcancel", null);
  }
}, [sel, steps, on] as const);

test("Coach: a drag that iOS stops reporting at 20 px still puts the keyboard away once the chat scrolls", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  const again = async () => { await page.locator("#cmsg").focus(); await page.evaluate(() => (window as any).__qa.keyboardShow(336)); };
  await coachTyping(page);
  await finger(page, ".coach-top", [["move", 10], ["move", 20], ["scroll"], ["end"]]);
  expect(await focused(page), "finger still down").not.toBe("cmsg");
  await expect(page.locator("html")).not.toHaveClass(/kb-coach/);
  await again();
  await finger(page, ".coach-top", [["move", 10], ["end"], ["wait", 60], ["scroll"]]);
  expect(await focused(page), "a quick flick: the scroll comes just after the finger lifts").not.toBe("cmsg");
  await again();
  await finger(page, ".coach-top", [["move", 10], ["cancel"], ["wait", 60], ["scroll"]]);
  expect(await focused(page), "iOS took the touch over for the scroll").not.toBe("cmsg");
});

test("Coach: the app scrolling by itself never puts the keyboard away while someone types", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await coachTyping(page);
  const stays = async (why: string) => expect(await focused(page), why).toBe("cmsg");
  await finger(page, ".coach-top", [["scroll"], ["end"], ["scroll"]]); await stays("a finger that rests while the chat scrolls");
  await finger(page, ".coach-top", [["move", 4], ["end"], ["scroll"]]); await stays("a tap with a tiny wobble");
  await finger(page, ".coach-top", [["move", 10], ["end"], ["wait", 400], ["scroll"]]); await stays("a scroll long after the finger lifted");
  await finger(page, "#csend", [["move", 10], ["end"], ["click"], ["scroll"]]); await stays("Send with a shaky finger, then the chat scrolls to the answer");
  await finger(page, "#cmsg", [["move", 20], ["scroll"], ["end"], ["scroll"]]); await stays("moving the caret inside the box");
  await page.evaluate(async () => { window.scrollTo(0, 200); await new Promise((ok) => setTimeout(ok, 100)); window.scrollTo(0, 0); await new Promise((ok) => setTimeout(ok, 100)); }); await stays("no finger at all");
});

test("a sheet that scrolls inside itself puts the keyboard away the same way", async ({ app: page }) => {
  await signUpAndSetup(page); await dismissPaywall(page);
  await UI.logShot(page).click();
  await UI.sheet(page).locator("#other-dose").click();
  await expect(UI.sheet(page).locator("#dose")).toBeFocused();
  await page.evaluate(() => (window as any).__qa.keyboardShow(300));
  await finger(page, "#sheet h1", [["move", 10], ["move", 20], ["scroll"], ["end"]], "#sheet .panel");
  expect(await focused(page)).not.toBe("dose");
  await expect(UI.sheet(page)).toBeVisible();
});
