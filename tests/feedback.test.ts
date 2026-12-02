// "Send feedback": what a tester's note carries (version, phone, City Hall level, island,
// graphics, last errors), how it's sent (and kept when offline), how the server stores and
// reports it, and how the daily fix list ranks it with the bug log.
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { contextLines, FB_BAD, feedbackContext, feedbackItem, feedbackText, graphicsOf, osOf, sendFeedback, testerId, type FbInfo } from "../src/feedback";
import { defaultSave, normalize as normalizeSave } from "../src/logic/save";
// @ts-expect-error plain JS module
import { feedbackRow, main, normalize, severityOf } from "../scripts/fix-list.mjs";
import worker from "../server/worker.js";

const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148";
const PIXEL = "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Mobile Safari/537.36";

const info = (over: Partial<FbInfo> = {}): FbInfo => ({
  game: "buildaroo", version: "2.0 (14)", device: "iPhone · Apple GPU", ua: IPHONE, screen: "menu city settings",
  recent: Array.from({ length: 7 }, (_, i) => ({ at: `2026-12-01T10:0${i}:00.000Z`, msg: `boom ${i}`, where: i % 2 ? `app.js:1:${i}` : "" })),
  ...over,
});

/** A save at City Hall `hall`, on its `island`th island. */
function at(hall: number, islandsDone = 0) {
  const s = defaultSave();
  s.chapters.done = hall - 1;
  s.islands = islandsDone;
  return s;
}

class Mem {
  m = new Map<string, string>();
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) { this.m.set(k, String(v)); }
  removeItem(k: string) { this.m.delete(k); }
}

describe("what a note carries", () => {
  it("reads the phone's system from the user agent", () => {
    expect(osOf(IPHONE)).toBe("iOS 18.1");
    expect(osOf(PIXEL)).toBe("Android 14");
    expect(osOf("curl/8")).toBe("");
  });

  it("names the graphics the town is really drawn with", () => {
    const s = defaultSave();
    expect(graphicsOf(s.settings)).toBe("Auto");
    s.settings.autoLow = true;
    expect(graphicsOf(s.settings)).toBe("Auto (Smooth)");
    s.settings.quality = "high"; s.settings.saver = true;
    expect(graphicsOf(s.settings)).toBe("High (Smooth), battery saver");
    s.settings.quality = "low";
    expect(graphicsOf(s.settings)).toBe("Smooth, battery saver");
  });

  it("adds the version, phone, City Hall level, island, graphics and the last five errors", () => {
    const c = feedbackContext(at(4, 1), info(), "de");
    expect(c).toMatchObject({ app: "Buildaroo 2.0 (14)", device: "iPhone · Apple GPU", os: "iOS 18.1", hall: 4, island: 2, islandsDone: 1, graphics: "Auto", lang: "de", screen: "menu city settings" });
    expect(c.errors).toHaveLength(5);
    expect(c.errors[4]).toBe("2026-12-01T10:06:00.000Z  boom 6");
    expect(c.errors[3]).toBe("2026-12-01T10:05:00.000Z  boom 5  (app.js:1:5)");
    expect(contextLines(c)).toEqual(["Buildaroo 2.0 (14)", "iPhone · Apple GPU · iOS 18.1", "City Hall 4 · island 2", "Graphics Auto", "5 recent errors"]);
    expect(contextLines(feedbackContext(at(1), info({ recent: [] })))).toContain("No errors so far");
  });

  it("works on a save from before islands were counted", () => {
    const old = normalizeSave({ chapters: { done: 2 } });
    expect(old).not.toBeNull();
    delete (old as { islands?: number }).islands;
    const c = feedbackContext(old!, info());
    expect(c.hall).toBe(3);
    expect(c.island).toBe(1);
    expect(c.islandsDone).toBe(0);
  });

  it("makes one /diag item: the start of the note as its message, how bad in the fix list's words, nothing personal", () => {
    const s = at(4);
    s.nickname = "SecretNick";
    const long = "x".repeat(2500);
    const it = feedbackItem("stuck", `  ${long}  `, "  Dee  ", "abcd2345", feedbackContext(s, info()));
    expect(it.kind).toBe("feedback");
    expect(it.msg).toHaveLength(300);
    expect(String(it.data.text)).toHaveLength(2000);
    expect(it.data).toMatchObject({ bad: "Couldn't continue", name: "Dee", tester: "abcd2345", hall: 4 });
    expect(JSON.stringify(it)).not.toContain("SecretNick");
    // Every choice reads as its own level in the fix list, worst first.
    const w = FB_BAD.map(b => severityOf(b.label).weight);
    expect([...w].sort((a, b) => b - a)).toEqual(w);
    expect(new Set(w).size).toBe(FB_BAD.length);
    expect(feedbackText(it)).toContain("City Hall 4 · island 1");
  });

  it("keeps one random tester id per install", () => {
    const m = new Mem();
    const a = testerId(m);
    expect(a).toMatch(/^[a-z0-9]{8}$/);
    expect(testerId(m)).toBe(a);
    expect(testerId(new Mem())).not.toBe(a);
  });
});

describe("sending", () => {
  let mem: Mem;
  beforeEach(() => { mem = new Mem(); vi.stubGlobal("localStorage", mem); });
  afterEach(() => vi.unstubAllGlobals());
  const item = (text: string) => feedbackItem("annoying", text, "", "abcd2345", feedbackContext(at(3), info()));

  it("posts to the server's /diag as kind feedback", async () => {
    const post = vi.fn(async () => new Response("{}", { status: 200 }));
    expect(await sendFeedback(item("Card covers the bubble"), { v: "buildaroo 2.0 (14)", dev: "iPhone" }, post as typeof fetch)).toBe("sent");
    const [url, init] = post.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/\/diag$/);
    const body = JSON.parse(String(init.body));
    expect(body).toMatchObject({ v: "buildaroo 2.0 (14)", dev: "iPhone" });
    expect(body.items[0]).toMatchObject({ kind: "feedback", msg: "Card covers the bubble" });
  });

  it("keeps a note when there's no connection and sends it with the next one", async () => {
    const down = vi.fn(async () => { throw new TypeError("Load failed"); });
    expect(await sendFeedback(item("first"), { v: "b", dev: "d" }, down as typeof fetch)).toBe("saved");
    const up = vi.fn(async () => new Response("{}", { status: 200 }));
    expect(await sendFeedback(item("second"), { v: "b", dev: "d" }, up as typeof fetch)).toBe("sent");
    const msgs = JSON.parse(String((up.mock.calls[0] as unknown as [string, RequestInit])[1].body)).items.map((i: { msg: string }) => i.msg);
    expect(msgs).toEqual(["first", "second"]);
    // (Nothing waits after that: a launch-time retry sends nothing.)
    const again = vi.fn(async () => new Response("{}", { status: 200 }));
    expect(await sendFeedback(null, { v: "b", dev: "d" }, again as typeof fetch)).toBe("sent");
    expect(again).not.toHaveBeenCalled();
  });
});

describe("the server and the fix list", () => {
  function d1() {
    const db = new DatabaseSync(":memory:");
    db.exec(readFileSync(new URL("../server/schema.sql", import.meta.url), "utf8"));
    const stmt = (sql: string, args: unknown[] = []): any => ({
      bind: (...a: unknown[]) => stmt(sql, a),
      first: async () => db.prepare(sql).get(...(args as never[])) ?? null,
      all: async () => ({ results: db.prepare(sql).all(...(args as never[])) }),
      run: async () => { const r = db.prepare(sql).run(...(args as never[])); return { meta: { changes: Number(r.changes) } }; },
    });
    return { prepare: (sql: string) => stmt(sql), batch: async (list: any[]) => Promise.all(list.map(s => s.run())) };
  }
  const call = (e: object, path: string, body?: unknown, headers: Record<string, string> = {}) => worker.fetch(new Request(`https://srv.example${path}`, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : { headers }), e);

  it("stores feedback apart from errors and reports it to the studio", async () => {
    const env = { DB: d1(), STATS_KEY: "sekret-key", ALLOWED_ORIGINS: "" };
    const note = feedbackItem("crash", "Froze when I opened the Album", "Dee", "abcd2345", feedbackContext(at(5, 1), info()));
    expect((await call(env, "/diag", { v: "buildaroo 2.0 (14)", dev: "iPhone · Apple GPU", items: [note, { kind: "error", msg: "boom" }] })).status).toBe(200);
    const body = await (await call(env, "/diag/report", undefined, { "x-stats-key": "sekret-key" })).json();
    expect(body.errors.map((e: { msg: string }) => e.msg)).toEqual(["boom"]);
    expect(body.feedback).toHaveLength(1);
    expect(body.feedback[0]).toMatchObject({ game: "buildaroo", v: "buildaroo 2.0 (14)", msg: "Froze when I opened the Album", bad: "Crashed or froze", name: "Dee", hall: 5, island: 2, graphics: "Auto" });
    expect(body.feedback[0].errors).toHaveLength(5);
    // (An unknown kind is still filed as an error, as before.)
    await call(env, "/diag", { v: "buildaroo 2.0 (14)", dev: "x", items: [{ kind: "hack", msg: "zap" }] });
    const again = await (await call(env, "/diag/report", undefined, { "x-stats-key": "sekret-key" })).json();
    expect(again.errors.map((e: { msg: string }) => e.msg).sort()).toEqual(["boom", "zap"]);
    expect(again.feedback).toHaveLength(1);
  });

  it("ranks in-game notes with the bug log, with the game's state beside them", async () => {
    // (The phone's errors came at 10:00-10:06: the notes sent at 10:10 carry them, the
    // one sent at 09:30 doesn't, so it isn't joined to the freeze.)
    const note = (text: string, bad: "crash" | "idea", tester: string, sent = "2026-12-01T10:10:00.000Z") => ({
      game: "buildaroo", v: "buildaroo 2.0 (14)", dev: "Pixel 7", at: sent,
      ...feedbackItem(bad, text, "", tester, feedbackContext(at(4), info({ ua: PIXEL, device: "Pixel 7" }))).data, msg: text,
    });
    const row = normalize(feedbackRow(note("Froze when I opened the Album", "crash", "aaaa2222")), "in-game feedback");
    expect(row).toMatchObject({ game: "Buildaroo", tester: "in-game aaaa2222", severity: "Crash or freeze", version: "2.0 (14)", phone: "Pixel 7 · Android 14" });
    expect(row.errors).toHaveLength(5);
    expect(row.context).toContain("City Hall 4");
    expect(normalize(feedbackRow(note("Old errors", "idea", "x", "2026-12-01T11:00:00.000Z")), "f").errors).toHaveLength(0);

    const dir = mkdtempSync(join(tmpdir(), "fixlist-fb-"));
    writeFileSync(join(dir, "bug-log.csv"), "ID,Date,Game,Tester,What happened,How bad,Status\n1,2026-11-30,Buildaroo,Ana,Bakery sign cut off,Small detail,New\n");
    writeFileSync(join(dir, "diag.json"), JSON.stringify({ errors: [], perf: [], feedback: [
      note("Froze when I opened the Album", "crash", "aaaa2222"),
      note("Game froze opening the album page", "crash", "bbbb3333"),
      note("A snowy island would be fun", "idea", "aaaa2222", "2026-12-01T09:30:00.000Z"),
    ] }));
    const quiet = process.stdout.write;
    process.stdout.write = () => true;
    try {
      const sum = await main(["--log", join(dir, "bug-log.csv"), "--diag", join(dir, "diag.json"), "--out", join(dir, "out"), "--date", "2026-12-01"]);
      expect(sum.open).toBe(3);
      expect(sum.p0).toBe(1);
      expect(sum.top[0]).toMatch(/^P0 Buildaroo: .*[Aa]lbum/);
      const md = readFileSync(join(dir, "out", "LATEST.md"), "utf8");
      expect(md).toContain("2 reports from 2 testers");
      expect(md).toContain("In the game: City Hall 4 · island 1 · graphics Auto");
      expect(md).toContain("3 in-game feedback notes");
    } finally { process.stdout.write = quiet; }
  });
});
