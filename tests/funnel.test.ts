// Anonymous progress milestones (src/funnel.ts): each City Hall level and each day 1/3/7
// return is sent once per install, even across reloads; the server keeps them apart from the
// trimmed machine reports and reports the funnel.
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import { FUNNEL_KEY, funnelCheck, funnelStep, readFunnel, type FunnelItem } from "../src/funnel";
import worker from "../server/worker.js";

const DAY = 20000;
const ID = "abcdef12-3456-7890-abcd-ef1234567890";

/** A stand-in for the device's storage, kept across "reloads". */
function store() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, m };
}

describe("progress milestones on the device", () => {
  it("sends each City Hall level once, and catches up on levels skipped in between", () => {
    let r = funnelStep(null, 1, DAY, true, () => ID);
    expect(r.items.map(i => i.msg)).toEqual(["hall1"]);
    expect(r.items[0].data).toEqual({ install: ID, day: 0, level: 1 });
    r = funnelStep(r.state, 1, DAY, true);
    expect(r.items).toEqual([]);
    r = funnelStep(r.state, 3, DAY + 2, true);
    expect(r.items.map(i => i.msg)).toEqual(["hall2", "hall3"]);
    // Moving to a new island starts the City Hall over: nothing is sent again.
    r = funnelStep(r.state, 2, DAY + 4, true);
    expect(r.items).toEqual([]);
    // Never past level 10.
    r = funnelStep(r.state, 14, DAY + 4, true);
    expect(r.items.map(i => i.msg)).toEqual(["hall4", "hall5", "hall6", "hall7", "hall8", "hall9", "hall10"]);
  });

  it("sends day 1, 3 and 7 returns once each, on those days only", () => {
    let st = funnelStep(null, 1, DAY, true, () => ID).state;
    const on = (d: number) => { const r = funnelStep(st, 1, DAY + d, true); st = r.state; return r.items.map(i => i.msg); };
    expect(on(1)).toEqual(["day1"]);
    expect(on(1)).toEqual([]);
    expect(on(2)).toEqual([]);
    expect(on(3)).toEqual(["day3"]);
    expect(on(5)).toEqual([]);
    expect(on(7)).toEqual(["day7"]);
    expect(on(7)).toEqual([]);
    expect(on(8)).toEqual([]);
  });

  it("marks an install that was already playing as late", () => {
    const r = funnelStep(null, 4, DAY, false, () => ID);
    expect(r.state.late).toBe(true);
    expect(r.items).toHaveLength(4);
    expect(r.items.every(i => i.data.late === true)).toBe(true);
  });

  it("survives a reload: what was sent is remembered in storage, with the same install id", () => {
    const s = store();
    const sent: FunnelItem[] = [];
    funnelCheck(s, 2, true, it => sent.push(it), DAY);
    expect(sent.map(i => i.msg)).toEqual(["hall1", "hall2"]);
    const id = readFunnel(s.getItem(FUNNEL_KEY))!.id;
    expect(id).toMatch(/^[A-Za-z0-9-]{8,40}$/);
    // "Reload": a fresh check reads the same storage.
    funnelCheck(s, 2, true, it => sent.push(it), DAY);
    expect(sent).toHaveLength(2);
    funnelCheck(s, 3, false, it => sent.push(it), DAY + 1);
    expect(sent.map(i => i.msg)).toEqual(["hall1", "hall2", "hall3", "day1"]);
    expect(new Set(sent.map(i => i.data.install))).toEqual(new Set([id]));
    // Only the random id and numbers go out.
    expect(Object.keys(sent[3].data).sort()).toEqual(["day", "install"]);
  });

  it("sends nothing when storage can't be written (it would repeat every launch)", () => {
    const sent: FunnelItem[] = [];
    funnelCheck({ getItem: () => null, setItem: () => { throw new Error("full"); } }, 3, true, it => sent.push(it), DAY);
    funnelCheck({ getItem: () => { throw new Error("blocked"); }, setItem: () => {} }, 3, true, it => sent.push(it), DAY);
    expect(sent).toEqual([]);
  });

  it("reads broken or foreign storage as a fresh start", () => {
    expect(readFunnel(null)).toBeNull();
    expect(readFunnel("{bad")).toBeNull();
    expect(readFunnel(JSON.stringify({ id: "x", first: 1 }))).toBeNull();
    expect(readFunnel(JSON.stringify({ id: ID, first: DAY, sent: ["hall1", 3] }))).toEqual({ id: ID, first: DAY, late: undefined, sent: ["hall1"] });
  });
});

// ---------- Server ----------

function d1() {
  const db = new DatabaseSync(":memory:");
  const schema = readFileSync(new URL("../server/schema.sql", import.meta.url), "utf8");
  db.exec(schema);
  db.exec(schema); // deploys run it again: it must be safe
  const stmt = (sql: string, args: unknown[] = []) => ({
    bind: (...a: unknown[]) => stmt(sql, a),
    first: async () => (db.prepare(sql).get(...(args as never[])) as unknown) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...(args as never[])) }),
    run: async () => { const r = db.prepare(sql).run(...(args as never[])); return { meta: { changes: Number(r.changes) } }; },
  });
  return { prepare: (sql: string) => stmt(sql), batch: async (list: { run(): Promise<unknown> }[]) => Promise.all(list.map(s => s.run())), raw: db };
}
const KEY = "studio-key-123";
const env = () => ({ DB: d1(), ALLOWED_ORIGINS: "", STATS_KEY: KEY });
type Env = ReturnType<typeof env>;
const post = (e: Env, items: unknown[], dev = "iPhone · Apple GPU") => worker.fetch(new Request("https://srv.example/diag", {
  method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ v: "buildaroo 2.0 (14)", dev, items }),
}), e);
const report = async (e: Env) => (await worker.fetch(new Request("https://srv.example/diag/report?days=7", { headers: { "x-stats-key": KEY } }), e)).json();
const prog = (msg: string, install: string, extra: Record<string, unknown> = {}) => ({ kind: "progress", msg, data: { install, day: 0, ...extra } });
const inst = (n: number) => `install-${String(n).padStart(4, "0")}`;

afterEach(() => vi.restoreAllMocks());

describe("progress milestones on the server", () => {
  it("reports how many installs reached each City Hall level and came back, counting each once", async () => {
    const e = env();
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    for (let i = 0; i < 5; i++) await post(e, [prog("hall1", inst(i))]);
    for (let i = 0; i < 3; i++) await post(e, [prog("hall2", inst(i)), prog("day1", inst(i), { day: 1 })]);
    await post(e, [prog("hall2", inst(0))]); // a resend after a lost reply
    await post(e, [prog("day3", inst(0), { day: 3 }), prog("day7", inst(0), { day: 7 })]);
    // An install already playing before tracking: counted apart.
    await post(e, [prog("hall1", inst(99), { late: true }), prog("hall2", inst(99), { late: true }), prog("hall3", inst(99), { late: true })]);
    // Junk is dropped, not stored as an error.
    await post(e, [prog("hall11", inst(1)), prog("hall3", "no"), prog("name:Bob", inst(1)), { kind: "progress", msg: "hall4" }]);
    const r = await report(e);
    expect(r.funnel.hall).toHaveLength(10);
    expect(r.funnel.hall.slice(0, 4)).toEqual([
      { level: 1, installs: 5, late: 1 }, { level: 2, installs: 3, late: 1 }, { level: 3, installs: 0, late: 1 }, { level: 4, installs: 0, late: 0 },
    ]);
    expect(r.funnel.returns).toEqual({ day1: 3, day3: 1, day7: 1 });
    expect(r.funnel.lateInstalls).toBe(1);
    expect(r.errors).toEqual([]);
    const stored = e.DB.raw.prepare("SELECT data FROM diag WHERE kind = 'progress' AND msg = 'day1' LIMIT 1").get() as { data: string };
    expect(JSON.parse(stored.data)).toEqual({ install: inst(0), day: 1 });
  });

  it("keeps progress rows when machine reports are trimmed, under their own cap", async () => {
    const e = env();
    const db = e.DB.raw;
    db.exec("BEGIN");
    const ins = db.prepare("INSERT INTO diag (at, kind, v, dev, msg, data) VALUES (?, ?, 'buildaroo 1', '', ?, ?)");
    for (let i = 0; i < 50; i++) ins.run(1000 + i, "progress", "hall1", JSON.stringify({ install: inst(i), day: 0, level: 1 }));
    for (let i = 0; i < 25000; i++) ins.run(5000 + i, "perf", "tower", "{}");
    db.exec("COMMIT");
    vi.spyOn(Math, "random").mockReturnValue(0);
    await post(e, [{ kind: "error", msg: "boom" }]);
    const count = (k: string) => (db.prepare("SELECT COUNT(*) AS n FROM diag WHERE kind = ?").get(k) as { n: number }).n;
    expect(count("progress")).toBe(50);
    expect(count("perf")).toBeLessThan(25000);
    expect(count("error")).toBe(1);
  });

  it("trims progress rows to the newest 200,000", async () => {
    const e = env();
    const db = e.DB.raw;
    db.exec("BEGIN");
    const ins = db.prepare("INSERT INTO diag (at, kind, v, dev, msg, data) VALUES (?, 'progress', 'buildaroo 1', '', 'hall1', '{}')");
    for (let i = 0; i < 200010; i++) ins.run(1000 + i);
    db.exec("COMMIT");
    vi.spyOn(Math, "random").mockReturnValue(0);
    await post(e, [{ kind: "perf", msg: "tower" }]);
    const left = db.prepare("SELECT COUNT(*) AS n, MIN(at) AS lo FROM diag WHERE kind = 'progress'").get() as { n: number; lo: number };
    expect(left.n).toBe(200000);
    expect(left.lo).toBe(1010);
  });
});
