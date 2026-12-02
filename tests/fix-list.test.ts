// The daily fix list (scripts/fix-list.mjs): reading the bug log and the Google Form export,
// grouping the same bug, ranking it, and the error server's /diag/report behind the studio key.
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { describe, expect, it } from "vitest";
// @ts-expect-error plain JS module
import { group, main, normalize, parseCsv, parseErrorReport, rank, severityOf } from "../scripts/fix-list.mjs";
import worker from "../server/worker.js";

const HEAD = "ID,Date,Game,Tester,Phone,iOS,Game version,Kind,How bad,What happened,Steps,Has error report,Status,Notes";
const LOG = [
  HEAD,
  '1,2027-01-05,Skyrise,(example) Maria,iPhone 11,26.1,1.0 (12),Slow or stutter,Annoying,Floor slider jumps around floor 30,Build a tower past 30 floors,Yes,Example row - delete,',
  '2,2027-01-06,Skyrise,Ana,iPhone 13 mini,26.1,1.0 (12),Something broke,Crashed or froze,"Game froze after the daily reward popup","Open game, claim daily reward",Yes,New,',
  '3,2027-01-06,Skyrise,Ben,iPhone SE,26.0,1.0 (12),Something broke,Crashed or froze,"Froze right after claiming the daily reward",,No,New,',
  '4,2027-01-06,Buildaroo,Ana,iPhone 13 mini,26.1,1.0 (7),Looks wrong,Small detail,"Bakery sign text cut off in German",,No,New,',
  '5,2027-01-06,Lumen Rush,Cy,iPhone 15,26.1,0.13.1,Idea,Just an idea,"Add a colorblind mode",,No,Fixed,',
].join("\n");

describe("reading reports", () => {
  it("parses quoted CSV with commas and newlines", () => {
    const rows = parseCsv('a,b\n"x, y","line1\nline2"\n');
    expect(rows).toEqual([{ a: "x, y", b: "line1\nline2" }]);
  });
  it("skips the example row and closed rows, keeps the rest", () => {
    const rs = parseCsv(LOG).map((r: Record<string, string>) => normalize(r, "log"));
    expect(rs.filter((r: { example: boolean }) => r.example)).toHaveLength(1);
    expect(rs.filter((r: { closed: boolean }) => r.closed)).toHaveLength(1);
  });
  it("reads the Google Form's column names", () => {
    const form = 'Timestamp,Which game?,What kind of report?,What happened?,How can we make it happen?,How often?,How bad is it?,Your phone,iOS version,Error report,Your name (so we can thank you)\n' +
      '1/6/2027 9:00:00,Buildaroo,Something broke or crashed,Lost my city after update,Update the app,Only once,I couldn\'t continue,iPhone 12,26.1,"Buildaroo 1.0 (7) · iPhone\n2027-01-06T13:59:00.000Z  Cannot read properties of undefined (reading \'hall\')  (app.js:1:200)",Dee';
    const [r] = parseCsv(form).map((x: Record<string, string>) => normalize(x, "form"));
    expect(r.game).toBe("Buildaroo");
    expect(r.severity).toBe("Can't continue");
    expect(r.tester).toBe("Dee");
    expect(r.errors[0].msg).toBe("Cannot read properties of undefined (reading 'hall')");
    expect(r.errors[0].where).toBe("app.js:1:200");
  });
  it("reads a pasted error report", () => {
    expect(parseErrorReport("Skyrise 1.0 · x\nNo errors on this device so far.")).toEqual([]);
    expect(parseErrorReport("2027-01-01T00:00:00.000Z  boom")).toEqual([{ at: "2027-01-01T00:00:00.000Z", msg: "boom", where: "" }]);
  });
  it("orders how bad a bug is", () => {
    const w = (s: string) => severityOf(s).weight;
    expect(w("Crashed or froze")).toBeGreaterThan(w("I couldn't continue"));
    expect(w("I couldn't continue")).toBeGreaterThan(w("Annoying"));
    expect(w("Annoying")).toBeGreaterThan(w("Small detail"));
    expect(w("Small detail")).toBeGreaterThan(w("Just an idea"));
  });
});

describe("grouping and ranking", () => {
  const open = () => parseCsv(LOG).map((r: Record<string, string>) => normalize(r, "log")).filter((r: { example: boolean; closed: boolean }) => !r.example && !r.closed);
  it("puts two testers' reports of the same freeze together, at the top as P0", () => {
    const g = rank(group(open()));
    expect(g).toHaveLength(2);
    expect(g[0].game).toBe("Skyrise");
    expect(g[0].reports).toHaveLength(2);
    expect(g[0].testers).toBe(2);
    expect(g[0].priority).toBe("P0");
    expect(g[1].priority).toBe("P2");
  });
  it("joins server errors to the tester report that pasted the same error", () => {
    const rs = open();
    rs[2].errors = [{ at: "", msg: "Bakery label overflow 12", where: "" }];
    const g = rank(group(rs, [{ game: "buildaroo", v: "buildaroo 1.0 (7)", msg: "Bakery label overflow 99", n: 40, devices: 9 }, { game: "skyrise", v: "skyrise 1.0 (12)", msg: "WebGL context lost", n: 3, devices: 2 }]));
    const bakery = g.find((x: { game: string; reports: unknown[] }) => x.game === "Buildaroo" && x.reports.length);
    expect(bakery.serverHits).toBe(40);
    expect(bakery.priority).not.toBe("P2");
    expect(g.some((x: { reports: unknown[]; server: unknown[] }) => !x.reports.length && x.server.length)).toBe(true);
  });
});

describe("a daily run", () => {
  it("writes the list and only calls things new once", async () => {
    const dir = mkdtempSync(join(tmpdir(), "fixlist-"));
    writeFileSync(join(dir, "bug-log.csv"), LOG);
    const argv = ["--log", join(dir, "bug-log.csv"), "--out", join(dir, "out"), "--state", join(dir, "state.json"), "--date", "2027-01-07"];
    const quiet = { write: process.stdout.write };
    process.stdout.write = () => true;
    try {
      const first = await main(argv);
      expect(first.new).toBe(2);
      expect(first.p0).toBe(1);
      const md = readFileSync(join(dir, "out", "fix-list-2027-01-07.md"), "utf8");
      expect(md).toContain("# Fix list, 2027-01-07");
      expect(md).toContain("Game froze after the daily reward popup");
      expect(md).not.toContain("Floor slider");
      expect(md).not.toContain("colorblind");
      const second = await main(argv);
      expect(second.new).toBe(0);
      writeFileSync(join(dir, "bug-log.csv"), LOG + '\n6,2027-01-07,Lumen Rush,Cy,iPhone 15,26.1,0.13.1,Slow,Annoying,"Stutters in district 4",,No,New,');
      expect((await main(argv)).new).toBe(1);
    } finally { process.stdout.write = quiet.write; }
  });
});

describe("error server summary", () => {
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

  it("is hidden without the studio key and groups errors with it", async () => {
    const env = { DB: d1(), STATS_KEY: "sekret-key", ALLOWED_ORIGINS: "" };
    await call(env, "/diag", { v: "skyrise 1.0 (12)", dev: "iPhone14,4", items: [{ kind: "error", msg: "boom", data: { at: "app.js:1:2" } }, { kind: "error", msg: "boom", data: { at: "app.js:1:2" } }] });
    await call(env, "/diag", { v: "skyrise 1.0 (12)", dev: "iPhone12,8", items: [{ kind: "error", msg: "boom", data: { at: "app.js:1:2" } }, { kind: "perf", msg: "tower", data: { fps: 30 } }] });
    expect((await call(env, "/diag/report")).status).toBe(404);
    expect((await call(env, "/diag/report", undefined, { "x-stats-key": "wrong-key!" })).status).toBe(404);
    const res = await call(env, "/diag/report", undefined, { "x-stats-key": "sekret-key" });
    const body = await res.json();
    expect(body.errors).toHaveLength(1);
    expect(body.errors[0]).toMatchObject({ game: "skyrise", msg: "boom", where: "app.js:1:2", n: 3, devices: 2 });
    expect(body.perf[0]).toMatchObject({ game: "skyrise", n: 1, fps: 30, slow: 1 });
  });
});
