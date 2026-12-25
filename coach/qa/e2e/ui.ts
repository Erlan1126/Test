// The gate's map of the app: every control a journey touches, found by what a person (and VoiceOver)
// sees, never by CSS classes. When the design changes a label, update it here, in one place.
// If a control can't be found by an accessible name, that is itself an accessibility bug.
import type { Page } from "@playwright/test";

const btn = (p: Page, name: RegExp) => p.getByRole("button", { name });
const sheet = (p: Page) => p.locator("#sheet");
// A control inside a You sheet: opens the row's sheet first unless that control is already showing.
const inSheet = (p: Page, row: string, name: RegExp) => ({
  click: async () => {
    const target = sheet(p).getByRole("button", { name });
    if (!(await target.isVisible().catch(() => false))) await p.locator(`#screen ${row}`).click();
    await target.click();
  },
});

/** Pick the day `step` days from the one on screen, through the calendar button (big update). */
const pickDay = async (p: Page, step: number) => {
  await p.locator("#cal").click();
  const day = await p.locator("#daypop .on").getAttribute("data-d");
  const d = new Date(`${day}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + step);
  await p.locator(`#daypop [data-d="${d.toISOString().slice(0, 10)}"]`).click();
  await p.locator("#daypop").waitFor({ state: "detached" });
};

/** The sheet has finished rising. A test's mouse pressed on a row that is still moving can lift on the next row, and the
 * browser then clicks neither ("Allow AI" never came, Dec 24). A finger is not affected: sately6-big-taps.spec.ts. */
export const settled = (p: Page) => p.waitForFunction(() => { const s = document.querySelector("#sheet") as HTMLElement | null, n = s?.querySelector(".panel"); return !!s && !s.hidden && !!n && n.getAnimations().every((a) => a.playState === "finished"); });

export const UI = {
  dayBack: (p: Page) => pickDay(p, -1),
  dayOn: (p: Page) => pickDay(p, 1),
  /** The way to the Pro page that is always there: You. Today shows one Pro prompt at a time, so which one varies. */
  seePro: (p: Page) => ({ click: async () => { await UI.tabMe(p).click(); await p.locator("#sub").click(); } }),
  // welcome + account
  getStarted: (p: Page) => btn(p, /get started/i),
  haveAccount: (p: Page) => btn(p, /already have an account/i),
  nameField: (p: Page) => p.getByLabel(/first name/i),
  emailField: (p: Page) => p.getByLabel(/^email/i),
  passwordField: (p: Page) => p.getByLabel(/^password/i),
  createAccount: (p: Page) => btn(p, /create account/i),
  logIn: (p: Page) => btn(p, /^log in$/i),
  formError: (p: Page) => p.locator(".err:not(:empty), .field-err").first(),
  // setup
  medicineSelect: (p: Page) => p.getByLabel(/^medicine/i),
  next: (p: Page) => p.locator("#screen").getByRole("button", { name: /^(next|continue)$/i }),
  weightNow: (p: Page) => p.getByLabel(/weight now|current weight/i),
  goalWeight: (p: Page) => p.getByLabel(/goal weight/i),
  confirmProtein: (p: Page) => btn(p, /looks good|use this goal/i),
  remindersOn: (p: Page) => btn(p, /turn on reminders/i),
  remindersNotNow: (p: Page) => btn(p, /not now/i),
  shareNo: (p: Page) => p.locator('[data-count="no"]'),
  shareYes: (p: Page) => p.locator('[data-count="yes"]'),
  // tabs
  tabToday: (p: Page) => p.locator("#tabs").getByRole("button", { name: /today/i }),
  tabProgress: (p: Page) => p.locator("#tabs").getByRole("button", { name: /progress/i }),
  tabMe: (p: Page) => p.locator("#tabs").getByRole("button", { name: /^(me|you)$/i }),
  // today
  // Since 6.5 (spec 14) Log meal lives only in the tab-bar accessory; typing is one step in its sheet.
  addMeal: (p: Page) => p.locator("#fab-log"),
  // 6.6 (spec 16): "Describe a meal" in the Log sheet now opens the Coach chat. The typed AI check still exists
  // behind a barcode the food database doesn't know ("Describe it instead"), so the gate reaches it that way.
  typeMeal: (p: Page) => ({ click: async () => {
    const was = await p.evaluate(() => { const q = (window as any).__qa; const b = q.barcode; q.barcode = "9999999999999"; return b; });
    await p.locator("#fab-log").click();
    await sheet(p).getByRole("button", { name: /scan a barcode/i }).click();
    await sheet(p).getByRole("button", { name: /describe it instead/i }).click();
    await p.evaluate((b) => { (window as any).__qa.barcode = b; }, was);
  } }),
  // 6.6: an easy-protein tile opens a portion step; logging one portion is the old one-tap.
  easyLog: (p: Page, name: RegExp = /./) => ({ click: async () => {
    await p.locator("#screen [data-easy]", { hasText: name }).first().click();
    await sheet(p).locator("#qlog").click();
  } }),
  whatToEat: (p: Page) => p.locator("#screen").getByRole("button", { name: /what to eat|meal ideas|ideas/i }).first(),
  addWater: (p: Page) => p.locator("#screen").getByRole("button", { name: /add 8 (ounces|oz)/i }).first(),
  logShot: (p: Page) => p.locator("#screen").getByRole("button", { name: /log shot/i }).last(), // the focus card can say "Log shot" too
  mealsList: (p: Page) => p.locator("#meals"),
  editMeal: (p: Page, name: RegExp) => p.getByRole("button", { name: new RegExp(`edit .*${name.source}`, "i") }),
  freeChecksNote: (p: Page) => p.getByText(/free AI checks? left/i),
  feeling: (p: Page, name: RegExp) => p.locator("#screen").getByRole("radio", { name }),
  checklist: (p: Page) => p.locator("#checklist"),
  syncNote: (p: Page) => p.getByText(/saved on this phone/i).first(),
  // sheets
  sheet,
  takePhoto: (p: Page) => sheet(p).getByRole("button", { name: /take a photo/i }),
  scanBarcode: (p: Page) => sheet(p).getByRole("button", { name: /scan a barcode/i }),
  allowAi: (p: Page) => sheet(p).getByRole("button", { name: /allow ai/i }),
  mealText: (p: Page) => sheet(p).getByRole("textbox"),
  checkIt: (p: Page) => sheet(p).getByRole("button", { name: /check it/i }),
  // A described meal shows its estimate first (preview); Log it saves it, Don't log leaves nothing behind.
  logIt: (p: Page) => sheet(p).getByRole("button", { name: /^log it$/i }),
  logIt: (p: Page) => sheet(p).getByRole("button", { name: /^log it$/i }),
  typeInstead: (p: Page) => sheet(p).getByRole("button", { name: /type it instead|describe it/i }),
  closeSheet: (p: Page) => sheet(p).getByRole("button", { name: /^(close|nice!|ok|done|maybe later|not now|cancel|don't log)$/i }).last(),
  maybeLater: (p: Page) => sheet(p).getByRole("button", { name: /maybe later|not now|continue free/i }).or(sheet(p).locator(".sheet-bar [data-close]")).first(), // 6.9: X at the top; "Continue free" from setup
  continue: (p: Page) => sheet(p).getByRole("button", { name: /^continue$/i }),
  planYearly: (p: Page) => sheet(p).getByRole("radio", { name: /yearly/i }),
  planMonthly: (p: Page) => sheet(p).getByRole("radio", { name: /monthly/i }),
  buy: (p: Page) => sheet(p).getByRole("button", { name: /start .*free|subscribe for/i }),
  restore: (p: Page) => sheet(p).getByRole("button", { name: /restore purchase/i }),
  saveShot: (p: Page) => sheet(p).getByRole("button", { name: /^log shot$/i }),
  deleteMeal: (p: Page) => sheet(p).getByRole("button", { name: /delete meal|tap again to delete/i }),
  // me (6.6: You is a summary; account, help and plan live in sheets)
  logOut: (p: Page) => inSheet(p, "#acct", /^log out$/i),
  deleteAccount: (p: Page) => inSheet(p, "#acct", /^delete account$/i),
  sendFeedback: (p: Page) => inSheet(p, "#help", /^send feedback$/i),
  doseSchedule: (p: Page) => inSheet(p, "#plan", /dose schedule/i),
  foodPrefs: (p: Page) => p.locator("#screen").getByRole("button", { name: /edit food preferences/i }),
  toast: (p: Page) => p.locator("#toast"),
};
