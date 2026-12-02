import { describe, expect, it } from "vitest";
import {
  contestNoticeAt, DAY_CAP, defaultPrefs, firstSession, fitWindow, FOREGROUND_GRACE_MS, inQuietHours, localDay, MIN_GAP_MS,
  normalizePrefs, noteSession, planNotices, SESSION_GAP_MS, VARIANTS, type NotifyPlanInput,
} from "../src/logic/notify";

// Local times (the rules are about the player's own clock). 2026-12-02 is a Wednesday.
const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();
const hm = (x: number) => { const d = new Date(x); return d.getHours() * 60 + d.getMinutes(); };
const base = (over: Partial<NotifyPlanInput> = {}): NotifyPlanInput => ({ now: at(2, 14), enabled: true, firstSession: false, ...over });

describe("quiet hours and the window", () => {
  it("knows the quiet hours (21:00 to 9:00)", () => {
    expect(inQuietHours(at(2, 21))).toBe(true);
    expect(inQuietHours(at(2, 23, 59))).toBe(true);
    expect(inQuietHours(at(2, 3))).toBe(true);
    expect(inQuietHours(at(2, 8, 59))).toBe(true);
    expect(inQuietHours(at(2, 9))).toBe(false);
    expect(inQuietHours(at(2, 20, 59))).toBe(false);
  });

  it("moves a finished thing to the next morning, and a deadline to the evening before", () => {
    expect(fitWindow(at(2, 15), "later")).toBe(at(2, 15));
    expect(fitWindow(at(2, 3), "later")).toBe(at(2, 9));
    expect(fitWindow(at(2, 22), "later")).toBe(at(3, 9));
    expect(fitWindow(at(2, 20, 45), "later")).toBe(at(3, 9));
    expect(fitWindow(at(2, 22), "earlier")).toBe(at(2, 20, 30));
    expect(fitWindow(at(2, 7), "earlier")).toBe(at(1, 20, 30));
  });

  it("never plans anything in the quiet hours, whatever the times", () => {
    for (let h = 0; h < 24; h++) {
      for (const m of [0, 29, 45]) {
        const t = at(2, h, m);
        const list = planNotices(base({ now: at(1, 10), vault: { at: t, amount: 1e9 }, builds: [{ at: t + 7e5, kind: "home", id: "g:1" }], tower: { at: t + 3e6, stage: 2 }, gift: { claimedToday: false, streak: 3 } }));
        for (const n of list) expect(inQuietHours(n.at), new Date(n.at).toString()).toBe(false);
      }
    }
  });
});

describe("the plan", () => {
  it("plans nothing in the first session, when turned off, or without permission", () => {
    const busy = { vault: { at: at(2, 18), amount: 5e6 }, gift: { claimedToday: false, streak: 2 } };
    expect(planNotices(base({ ...busy, firstSession: true }))).toEqual([]);
    expect(planNotices(base({ ...busy, enabled: false }))).toEqual([]);
    expect(planNotices(base(busy)).length).toBeGreaterThan(0);
  });

  it("says the vault is full at the time it fills, with the amount", () => {
    const [v] = planNotices(base({ vault: { at: at(2, 17, 10), amount: 4.2e9 } }));
    expect(v).toMatchObject({ kind: "vault", at: at(2, 17, 10), data: { amount: 4.2e9 } });
  });

  it("holds a vault that fills at night until 9:00", () => {
    const [v] = planNotices(base({ vault: { at: at(3, 2), amount: 1 } }));
    expect(v.at).toBe(at(3, 9));
  });

  it("keeps to two a day, the most useful first", () => {
    const list = planNotices(base({
      vault: { at: at(2, 15), amount: 9 }, builds: [{ at: at(2, 16), kind: "hq", id: "pizza" }],
      tower: { at: at(2, 19), stage: 1 }, gift: { claimedToday: false, streak: 0 },
    }));
    const today = list.filter(n => localDay(n.at) === localDay(at(2, 12)));
    expect(today.length).toBe(DAY_CAP);
    expect(today.map(n => n.kind).sort()).toEqual(["tower", "vault"]);
    // Every day of the plan, two at most.
    const per = new Map<number, number>();
    for (const n of list) per.set(localDay(n.at), (per.get(localDay(n.at)) ?? 0) + 1);
    for (const c of per.values()) expect(c).toBeLessThanOrEqual(DAY_CAP);
  });

  it("spaces two on one day at least two hours apart", () => {
    const list = planNotices(base({ vault: { at: at(2, 15), amount: 9 }, builds: [{ at: at(2, 15, 30), kind: "home", id: "g:1" }] }));
    expect(list.map(n => n.kind)).toEqual(["vault", "build"]);
    expect(list[1].at - list[0].at).toBeGreaterThanOrEqual(MIN_GAP_MS);
    // ...and drops the second if that would run into the evening's quiet hours.
    const late = planNotices(base({ vault: { at: at(2, 20), amount: 9 }, builds: [{ at: at(2, 20, 10), kind: "home", id: "g:1" }] }));
    expect(late.map(n => n.kind)).toEqual(["vault"]);
  });

  it("gives at most one daily gift reminder a day, skipping today once it's claimed", () => {
    const open = planNotices(base({ gift: { claimedToday: false, streak: 4 } })).filter(n => n.kind === "gift");
    expect(open.map(n => localDay(n.at) - localDay(at(2, 12)))).toEqual([0, 1, 2]);
    expect(open.every(n => hm(n.at) === 18 * 60)).toBe(true);
    expect(open[0].data.streak).toBe(4);
    expect(open[1].data.streak).toBe(0);
    const claimed = planNotices(base({ gift: { claimedToday: true, streak: 5 } })).filter(n => n.kind === "gift");
    expect(claimed.map(n => localDay(n.at) - localDay(at(2, 12)))).toEqual([1, 2, 3]);
    expect(claimed[0].data.streak).toBe(5);
    // Past today's hour: tomorrow on.
    const evening = planNotices(base({ now: at(2, 19), gift: { claimedToday: false, streak: 1 } })).filter(n => n.kind === "gift");
    expect(localDay(evening[0].at)).toBe(localDay(at(3, 12)));
  });

  it("tells about the next few builds, each on its own time", () => {
    const list = planNotices(base({ builds: [
      { at: at(4, 12), kind: "home", id: "g:2" }, { at: at(2, 16), kind: "hq", id: "pizza" },
      { at: at(3, 2), kind: "office", id: "" }, { at: at(5, 12), kind: "home", id: "g:9" },
    ] }));
    expect(list.map(n => [n.data.kind, hm(n.at)])).toEqual([["hq", 16 * 60], ["office", 9 * 60], ["home", 12 * 60]]);
    expect(list.map(n => n.id)).toEqual([211, 212, 213]);
  });

  it("honours the Settings switches per kind", () => {
    const list = planNotices(base({ off: ["gift"], vault: { at: at(2, 15), amount: 9 }, gift: { claimedToday: false, streak: 0 } }));
    expect(list.map(n => n.kind)).toEqual(["vault"]);
  });

  it("while the game is open, nothing in the next hour", () => {
    const soon = { builds: [{ at: at(2, 14, 20), kind: "home", id: "g:1" }], tower: { at: at(2, 17), stage: 1 } };
    expect(planNotices(base({ ...soon, foreground: true })).map(n => n.kind)).toEqual(["tower"]);
    expect(planNotices(base(soon)).map(n => n.kind)).toEqual(["build", "tower"]);
    expect(FOREGROUND_GRACE_MS).toBe(3600e3);
  });

  it("varies the wording from day to day, and gives each its own id", () => {
    const list = planNotices(base({ gift: { claimedToday: false, streak: 0 } }));
    expect(new Set(list.map(n => n.variant)).size).toBe(3);
    for (const n of list) expect(n.variant).toBeLessThan(VARIANTS[n.kind]);
    expect(new Set(list.map(n => n.id)).size).toBe(list.length);
  });

  it("ignores broken times and plans nothing past a week", () => {
    expect(planNotices(base({ vault: { at: NaN, amount: 9 }, builds: [{ at: at(1, 9), kind: "home", id: "" }], tower: { at: at(20, 12), stage: 1 } }))).toEqual([]);
  });
});

describe("the weekly contest", () => {
  it("reminds on Sunday evening when the week ends at midnight or later", () => {
    // Ends Monday 00:00 local: Sunday 18:00.
    expect(contestNoticeAt(at(7, 0))).toBe(at(6, 18));
    // Ends Monday 9:00 local (a time zone east of UTC): still Sunday 18:00.
    expect(contestNoticeAt(at(7, 9))).toBe(at(6, 18));
  });

  it("reminds two hours ahead when the week ends on Sunday afternoon", () => {
    expect(contestNoticeAt(at(6, 16))).toBe(at(6, 14));
  });

  it("is planned only when the player is in it, and first in the day", () => {
    const list = planNotices(base({ now: at(6, 10), contest: { endsAt: at(7, 0) }, gift: { claimedToday: false, streak: 0 }, vault: { at: at(6, 12), amount: 9 }, builds: [{ at: at(6, 13), kind: "home", id: "" }] }));
    const sunday = list.filter(n => localDay(n.at) === localDay(at(6, 12)));
    expect(sunday.map(n => n.kind).sort()).toEqual(["contest", "vault"]);
    expect(list.find(n => n.kind === "contest")!.data.hours).toBe(6);
  });
});

describe("sessions and prefs", () => {
  it("counts a new session after a long enough gap", () => {
    let p = noteSession(defaultPrefs(), 1e12);
    expect(firstSession(p)).toBe(true);
    p = noteSession(p, 1e12 + 60e3);
    expect(firstSession(p)).toBe(true);
    p = noteSession(p, 1e12 + 60e3 + SESSION_GAP_MS);
    expect(firstSession(p)).toBe(false);
    expect(p.sessions).toBe(2);
  });

  it("treats a player who already had a city as past the first session", () => {
    expect(firstSession(noteSession(defaultPrefs(), 1e12, true))).toBe(false);
  });

  it("makes broken stored prefs safe", () => {
    expect(normalizePrefs(null)).toEqual(defaultPrefs());
    expect(normalizePrefs({ on: "yes", off: ["gift", "nope", "gift"], asked: -4, sessions: 2.7, seen: "x" })).toEqual({ on: false, off: ["gift"], asked: 0, sessions: 2, seen: 0 });
  });
});
