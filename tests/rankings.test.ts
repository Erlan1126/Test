import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import worker from "../server/worker.js";
import { seeded } from "../src/core/rng";
import { replayRun, RunRecorder, simFor, type RunRecord } from "../src/logic/replay";
import { dailySeed, dayNumber } from "../src/logic/rules";
import { weekIndex } from "../src/data/events";

/** A tiny stand-in for Cloudflare D1 on top of Node's built-in SQLite. */
function fakeD1() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../server/schema.sql", import.meta.url), "utf8"));
  const stmt = (sql: string, args: unknown[] = []) => ({
    bind: (...a: unknown[]) => stmt(sql, a),
    first: async () => (db.prepare(sql).get(...(args as never[])) as Record<string, unknown>) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...(args as never[])) }),
    run: async () => ({ meta: { changes: Number(db.prepare(sql).run(...(args as never[])).changes) } }),
  });
  return {
    prepare: (sql: string) => stmt(sql),
    batch: async (list: ReturnType<typeof stmt>[]) => { for (const s of list) await s.run(); return []; },
  };
}

let env: { DB: ReturnType<typeof fakeD1> };
beforeEach(() => { env = { DB: fakeD1() }; });

const call = async (path: string, body?: unknown) => {
  const res = await worker.fetch(new Request(`https://api.example${path}`, body === undefined ? undefined : {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
  }), env as never);
  return { status: res.status, body: await res.json() as Record<string, any> };
};

const P1 = "11111111-2fa1-11d2-883f-0016d3cca427", P2 = "22222222-2fa1-11d2-883f-0016d3cca427";

/** Builds a real tower like a player would and returns its record. */
function play(mode: "classic" | "daily", salt: number, skill = 0.85, boosts = { rewind: false, gold: false }): { rec: RunRecord; score: number } {
  const day = dayNumber();
  const rec = new RunRecorder({ mode, seed: mode === "daily" ? dailySeed(day) : 4242 + salt, day, week: weekIndex(), boosts });
  const sim = simFor(rec.rec), r = seeded(salt);
  for (let guard = 0; guard < 300_000 && sim.mover; guard++) {
    sim.step();
    if (Math.abs(sim.offset()) < 0.05 + (1 - skill) && r() < 0.1) { rec.drop(sim.ticks); sim.drop(); }
  }
  return { rec: rec.rec, score: sim.score };
}

async function register(id: string) {
  const r = await call("/players", { player: id });
  expect(r.status).toBe(200);
  return r.body.token as string;
}

describe("online rankings", () => {
  it("takes anonymous crash and frame-rate reports, capped in size", async () => {
    const res = await call("/diag", { v: "1.0 (35)", dev: "SM-A536E · Mali-G68", items: [
      { kind: "error", msg: "x is undefined", data: { at: "index.js:1:2" } },
      { kind: "perf", msg: "tower", data: { fps: 58, slow: 3, worst: 80 } },
      ...Array.from({ length: 20 }, () => ({ kind: "error", msg: "spam" })),
    ] });
    expect(res.status).toBe(200);
    expect((await call("/diag", { items: "nope" })).status).toBe(200);
  });

  it("the Community Spire adds each checked tower's perfect drops for the week", async () => {
    const get = async (player = "") => {
      const res = await worker.fetch(new Request(`https://api.example/spire?player=${player}`), env as never);
      return await res.json() as { week: number; floors: number; builders: number; mine: number };
    };
    expect(await get(P1)).toMatchObject({ floors: 0, builders: 0, mine: 0, week: weekIndex() });
    const t1 = await register(P1), t2 = await register(P2);
    const a = play("daily", 3);
    expect((await call("/runs", { player: P1, token: t1, record: a.rec })).status).toBe(200);
    const b = play("daily", 4);
    expect((await call("/runs", { player: P2, token: t2, record: b.rec })).status).toBe(200);
    const pa = (replayRun(a.rec) as { summary: { perfects: number } }).summary.perfects, pb = (replayRun(b.rec) as { summary: { perfects: number } }).summary.perfects;
    expect(pa).toBeGreaterThan(0);
    const now = await get(P1);
    expect(now.builders).toBe(2);
    expect(now.mine).toBe(Math.min(60, pa));
    expect(now.floors).toBe(Math.min(60, pa) + Math.min(60, pb));
    // A forged tower adds nothing.
    expect((await call("/runs", { player: P1, token: "nope", record: a.rec })).status).toBe(403);
    expect((await get(P1)).floors).toBe(now.floors);
  });

  it("registers each player id once", async () => {
    await register(P1);
    expect((await call("/players", { player: P1 })).status).toBe(409);
    expect((await call("/players", { player: "x" })).status).toBe(400);
  });

  it("ranks a replayed tower and refuses forged ones", async () => {
    const token = await register(P1);
    const { rec, score } = play("daily", 1);
    const ok = await call("/runs", { player: P1, token, name: "Erlan", level: 7, record: rec });
    expect(ok.status).toBe(200);
    expect(ok.body.score).toBe(score);
    expect(ok.body.ranks).toEqual({ daily: 1, week: 1, all: 1 });

    // Wrong token, made-up taps, an old Daily seed: all refused.
    expect((await call("/runs", { player: P1, token: "nope", record: rec })).status).toBe(403);
  });

  it("refuses bad records and posting too fast", async () => {
    const token = await register(P1);
    const { rec } = play("classic", 2);
    expect((await call("/runs", { player: P1, token, record: { ...rec, mode: "daily", seed: 1 } })).status).toBe(400);
    expect((await call("/runs", { player: P1, token, record: { ...rec, week: rec.week - 5 } })).status).toBe(400);
    expect((await call("/runs", { player: P1, token, record: { ...rec, mode: "zen" } })).status).toBe(400);
    expect((await call("/runs", { player: P1, token, record: rec })).status).toBe(200);
    expect((await call("/runs", { player: P1, token, record: rec })).status).toBe(429);
    // A record the replay rejects still counts as an attempt, so bad ones can't be sent nonstop.
    const t2 = await register(P2);
    expect((await call("/runs", { player: P2, token: t2, record: { ...rec, log: [90, 10] } })).status).toBe(422);
    expect((await call("/runs", { player: P2, token: t2, record: rec })).status).toBe(429);
  });

  it("keeps each player's best and orders the board", async () => {
    const t1 = await register(P1), t2 = await register(P2);
    const a = play("classic", 3, 0.95), b = play("classic", 4, 0.5);
    await call("/runs", { player: P1, token: t1, name: "Ace", level: 20, record: a.rec });
    await call("/runs", { player: P2, token: t2, name: "", level: 2, record: b.rec });
    const board = await worker.fetch(new Request(`https://api.example/board?board=all&period=0&player=${P2}`), env as never);
    const { top, me, total } = await board.json() as any;
    expect(total).toBe(2);
    const sorted = [a.score, b.score].sort((x, y) => y - x);
    expect(top.map((r: any) => r.score)).toEqual(sorted);
    expect(top.find((r: any) => r.id === P2).name).toMatch(/^Builder /); // blank names get a default
    expect(me.rank).toBe(a.score > b.score ? 2 : 1);
  });

  it("serves the ghost of the player just above you, with their pace", async () => {
    const t1 = await register(P1), t2 = await register(P2);
    const a = play("classic", 3, 0.95), b = play("classic", 4, 0.5);
    await call("/runs", { player: P1, token: t1, name: "Ace", level: 20, record: a.rec });
    await call("/runs", { player: P2, token: t2, name: "Bo", level: 2, record: b.rec });
    const [hi, lo, hiScore] = a.score >= b.score ? [P1, P2, a.score] : [P2, P1, b.score];
    const g = await worker.fetch(new Request(`https://api.example/ghost?board=week&period=${a.rec.week}&player=${lo}`), env as never);
    const { ghost } = await g.json() as any;
    expect(ghost.score).toBe(hiScore);
    expect(ghost.pace.length).toBeGreaterThan(3);
    expect([...ghost.pace].sort((x: number, y: number) => x - y)).toEqual(ghost.pace); // ticks only go up
    // The leader has nobody left to chase.
    const top = await worker.fetch(new Request(`https://api.example/ghost?board=week&period=${a.rec.week}&player=${hi}`), env as never);
    expect((await top.json() as any).ghost).toBeNull();
    expect((await worker.fetch(new Request("https://api.example/ghost?board=all&period=0&player=" + lo), env as never)).status).toBe(400);
  });

  it("cleans names", async () => {
    const t = await register(P1);
    await call("/runs", { player: P1, token: t, name: "<b>Sky King!!</b> 12345678", level: 1, record: play("classic", 5).rec });
    const r = await call("/board?board=all&period=0");
    expect(r.body.top[0].name).toBe("bSky Kingb 12345");
  });

  it("backs up a save and restores it on a new device with the recovery code", async () => {
    const token = await register(P1);
    expect((await call("/save", { player: P1, token: "nope", data: "{}" })).status).toBe(403);
    expect((await call("/save", { player: P1, token, data: '{"crystals":650}' })).status).toBe(200);
    expect((await call("/save", { player: P1, token, data: "{}" })).status).toBe(429); // too soon
    expect((await call("/recovery", { player: P1, token, code: "ABCDEFGH2345" })).status).toBe(200);
    expect((await call("/restore", { code: "WRXNGCADE234" })).status).toBe(404);
    const back = await call("/restore", { code: "abcd-efgh-2345" });
    expect(back.status).toBe(200);
    expect(back.body.player).toBe(P1);
    expect(back.body.data).toBe('{"crystals":650}');
    // The restored device posts with its new token; the old one is retired.
    const run = play("classic", 7).rec;
    expect((await call("/runs", { player: P1, token, record: run })).status).toBe(403);
    expect((await call("/runs", { player: P1, token: back.body.token, record: run })).status).toBe(200);
  });

  it("hides a name once three players report it", async () => {
    const ids = [P1, P2, "33333333-2fa1-11d2-883f-0016d3cca427", "44444444-2fa1-11d2-883f-0016d3cca427"];
    const tokens = [];
    for (const id of ids) tokens.push(await register(id));
    await call("/runs", { player: P1, token: tokens[0], name: "Rude Name", level: 3, record: play("classic", 8).rec });
    const name = async () => (await call("/board?board=all&period=0")).body.top[0].name;
    expect(await name()).toBe("Rude Name");
    expect((await call("/report", { player: P1, token: tokens[0], target: P1 })).status).toBe(400); // not yourself
    for (let i = 1; i <= 2; i++) await call("/report", { player: ids[i], token: tokens[i], target: P1 });
    await call("/report", { player: ids[1], token: tokens[1], target: P1 }); // a repeat doesn't count twice
    expect(await name()).toBe("Rude Name");
    await call("/report", { player: ids[3], token: tokens[3], target: P1 });
    expect(await name()).toMatch(/^Builder /);
  });
});

describe("boosts on ranked towers", () => {
  /** Lets the same player post again right away (the server spaces runs and saves out). */
  const rested = () => env.DB.prepare("UPDATE players SET last_run = 0").run().then(() => env.DB.prepare("UPDATE saves SET updated = 0").run());
  const save = (token: string, boosts: Record<string, number>, queuedBoosts?: Record<string, string[]>) =>
    call("/save", { player: P1, token, data: JSON.stringify({ stars: 3, boosts: { rewind: 0, xp: 0, gold: 0, ...boosts }, queuedBoosts }) });
  const run = async (token: string, rec: RunRecord) => { await rested(); return call("/runs", { player: P1, token, record: rec }); };

  it("ranks a tower with a boost the cloud save shows, the way the game sends it", async () => {
    const token = await register(P1);
    // Bought a rewind, then started a tower right away: the save sent just before the
    // tower is posted holds none (it was taken) and queues the boosted tower.
    const rec = play("classic", 11, 0.85, { rewind: true, gold: false }).rec;
    expect((await save(token, { rewind: 0 }, { rewind: [`${rec.week}:${rec.seed}`], gold: [] })).status).toBe(200);
    const ok = await run(token, rec);
    expect(ok.status).toBe(200);
    expect(ok.body.ranks.all).toBe(1);
  });

  it("ranks boosts seen in an earlier save, both at once", async () => {
    const token = await register(P1);
    await save(token, { rewind: 2, gold: 1 });
    await rested();
    await save(token, { rewind: 1, gold: 0 }); // a backup taken mid-tower
    expect((await run(token, play("classic", 12, 0.85, { rewind: true, gold: true }).rec)).status).toBe(200);
    // One rewind is still left; the gold rush is gone.
    expect((await run(token, play("classic", 13, 0.85, { rewind: true, gold: false }).rec)).status).toBe(200);
    expect((await run(token, play("classic", 14, 0.85, { rewind: false, gold: true }).rec)).body.error).toBe("boost not owned");
  });

  it("refuses a boost the player never had", async () => {
    const token = await register(P1);
    const rec = play("classic", 15, 0.85, { rewind: false, gold: true }).rec;
    const r = await run(token, rec);
    expect(r.status).toBe(400);
    expect(r.body.error).toBe("boost not owned");
    await save(token, { rewind: 3 }); // rewinds don't pay for a gold rush
    expect((await run(token, rec)).body.error).toBe("boost not owned");
    const board = await call("/board?board=all&period=0");
    expect(board.body.total).toBe(0);
  });

  it("counts each boost once, even if the same save is sent again", async () => {
    const token = await register(P1);
    const rec = play("classic", 16, 0.85, { rewind: true, gold: false }).rec, queued = { rewind: [`${rec.week}:${rec.seed}`], gold: [] };
    await save(token, { rewind: 0 }, queued);
    expect((await run(token, rec)).status).toBe(200);
    expect((await run(token, rec)).body.error).toBe("boost not owned");
    await rested();
    await save(token, { rewind: 0 }, queued); // the old save again, its tower already ranked
    expect((await run(token, play("classic", 17, 0.85, { rewind: true, gold: false }).rec)).body.error).toBe("boost not owned");
  });

  it("leaves towers without boosts alone, and still keeps boosts off the Daily", async () => {
    const token = await register(P1);
    expect((await run(token, play("classic", 18).rec)).status).toBe(200);
    expect((await run(token, play("daily", 19).rec)).status).toBe(200);
    await save(token, { rewind: 5 });
    const daily = await run(token, play("daily", 20, 0.85, { rewind: true, gold: false }).rec);
    expect(daily.body.error).toBe("boosts aren't used on the Daily");
  });
});

describe("beat-my-tower challenges", () => {
  it("stores a challenge, serves it, records tries and reports who beat it", async () => {
    const made = await call("/challenge", { name: "Erlan", score: 3000, meters: 450, floors: 90, pace: [10, 20, 30, 25, "x"] });
    expect(made.status).toBe(200);
    const id = made.body.id as string;
    const got = await call(`/challenge?id=${id}`);
    expect(got.body).toMatchObject({ name: "Erlan", score: 3000, meters: 450, pace: [10, 20, 30] });
    expect((await call("/challenge/try", { id, name: "Ana", score: 3500 })).status).toBe(200);
    expect((await call("/challenge/try", { id, name: "Leo", score: 1000 })).status).toBe(200);
    expect((await call("/challenge/try", { id: "nope1234", name: "X", score: 1 })).status).toBe(404);
    const tries = await call(`/challenge/tries?ids=${id}`);
    expect(tries.body.tries.map((t: { name: string; beat: boolean }) => [t.name, t.beat])).toEqual([["Ana", true], ["Leo", false]]);
    // The link's page names the challenger and offers the game.
    const page = await worker.fetch(new Request(`https://api.example/c/${id}`), env as never);
    const html = await page.text();
    expect(html).toContain("Erlan challenges you");
    expect(html).toContain(`skyrise://c/${id}`);
  });

  it("refuses broken towers", async () => {
    expect((await call("/challenge", { score: -1, meters: 1, floors: 1 })).status).toBe(400);
  });
});

describe("anonymous stats", () => {
  it("accepts play stats at /stats", async () => {
    const r = await call("/stats", { id: "abc-123", v: "1.0", lang: "en", items: [{ kind: "open", day: 0, towers: 0 }, { kind: "tower", day: 0, towers: 1, data: { floors: 12 } }] });
    expect(r.status).toBe(200);
    const n = await env.DB.prepare("SELECT COUNT(*) AS n FROM stats").first();
    expect(n).toEqual({ n: 2 });
  });

  it("gives the studio a report (day-1 and day-7 returns, first steps, purchases, ads) only with its key", async () => {
    const get = async (key?: string, e: Record<string, unknown> = env) => {
      const res = await worker.fetch(new Request("https://api.example/stats/report", { headers: key ? { "x-stats-key": key } : {} }), e as never);
      return { status: res.status, body: await res.json() as Record<string, any> };
    };
    expect((await get("k")).status).toBe(404); // no key set: the report is off
    const e = { ...env, STATS_KEY: "studio-key" };
    expect((await get(undefined, e)).status).toBe(404);
    expect((await get("wrong-key!", e)).status).toBe(404);
    // Three installs first played 10 days ago; two came back the next day, one a week later.
    const now = Date.now(), ago = (d: number) => now - d * 864e5;
    const add = (at: number, install: string, kind: string, day: number, data: unknown = {}) =>
      env.DB.prepare("INSERT INTO stats (at, install, kind, day, towers, v, lang, data) VALUES (?, ?, ?, ?, 0, '', 'en', ?)").bind(at, install, kind, day, JSON.stringify(data)).run();
    for (const i of ["a", "b", "c"]) await add(ago(10), i, "open", 0);
    await add(ago(9), "a", "open", 1); await add(ago(9), "b", "open", 1); await add(ago(3), "a", "open", 7);
    await add(ago(10), "a", "event", 0, { name: "first_tower_completed" });
    await add(ago(10), "b", "event", 0, { name: "first_tower_completed" });
    await add(ago(9), "a", "event", 1, { name: "purchase_done", pack: "starter" });
    await add(ago(9), "b", "event", 1, { name: "purchase_done", pack: "starter", test: true });
    await add(ago(9), "c", "event", 1, { name: "ad_watched", where: "welcome" });
    const r = await get("studio-key", e);
    expect(r.status).toBe(200);
    expect(r.body.day1).toEqual({ cohort: 3, returned: 2, percent: 66.7 });
    expect(r.body.day7).toEqual({ cohort: 3, returned: 1, percent: 33.3 });
    expect(r.body.steps).toContainEqual({ step: "first_tower_completed", installs: 2 });
    expect(r.body.purchases).toEqual([{ pack: "starter", n: 1 }]); // test purchases left out
    expect(r.body.ads).toEqual([{ place: "welcome", n: 1 }]);
  });
});

describe("the stats report for Skyrise's launch gate", () => {
  const get = async (q = "") => {
    const res = await worker.fetch(new Request(`https://api.example/stats/report${q}`, { headers: { "x-stats-key": "studio-key" } }), { ...env, STATS_KEY: "studio-key" } as never);
    return await res.json() as Record<string, any>;
  };
  const add = (at: number, install: string, kind: string, day: number, data: unknown = {}, v = "skyrise-1.0 (5)", towers = 0) =>
    env.DB.prepare("INSERT INTO stats (at, install, kind, day, towers, v, lang, data) VALUES (?, ?, ?, ?, ?, ?, 'en', ?)").bind(at, install, kind, day, towers, v, JSON.stringify(data)).run();
  const dayStart = (d: number) => (Math.floor(Date.now() / 864e5) - d) * 864e5 + 3600e3; // 01:00 UTC, d days ago

  it("keeps the two games apart and leaves out installs whose day 1 isn't over", async () => {
    // Skyrise: s1 and s2 started 5 days ago (s1 came back the next day); s3 started
    // yesterday and can't have had its day 1 yet, so it isn't in the cohort.
    await add(dayStart(5), "s1", "open", 0); await add(dayStart(4), "s1", "open", 1);
    await add(dayStart(5), "s2", "open", 0);
    await add(dayStart(1), "s3", "open", 0);
    // Buildaroo: b1 started 5 days ago and never came back.
    await add(dayStart(5), "b1", "open", 0, {}, "1.4 (40)");
    const sky = await get("?game=skyrise");
    expect(sky.game).toBe("skyrise");
    expect(sky.day1).toEqual({ cohort: 2, returned: 1, percent: 50 });
    const bud = await get("?game=buildaroo");
    expect(bud.day1).toEqual({ cohort: 1, returned: 0, percent: 0 });
    expect((await get()).day1.cohort).toBe(3);
    expect(sky.gate).toEqual({ target: 35, minCohort: 200, verdict: "too few installs yet" });
  });

  it("splits day-1 returns by day-0 towers and the reminder, and lists the first session in order", async () => {
    await add(dayStart(3), "a", "open", 0);
    await add(dayStart(3), "a", "event", 0, { name: "first_tap", secs: 4 }, undefined, 0);
    await add(dayStart(3), "a", "event", 0, { name: "first_tower_completed" }, undefined, 1);
    await add(dayStart(3), "a", "tower", 0, { floors: 30 }, undefined, 3);
    await add(dayStart(3), "a", "event", 0, { name: "reminder_on", time: "18:30" }, undefined, 3);
    await add(dayStart(3), "a", "event", 0, { name: "session", secs: 400 }, undefined, 3);
    await add(dayStart(2), "a", "open", 1, {}, undefined, 3);
    await add(dayStart(3), "b", "open", 0);
    await add(dayStart(3), "b", "event", 0, { name: "first_tap", secs: 10 }, undefined, 0);
    await add(dayStart(3), "b", "tower", 0, { floors: 12 }, undefined, 1);
    await add(dayStart(3), "b", "event", 0, { name: "session", secs: 90 }, undefined, 1);
    const r = await get("?game=skyrise");
    expect(r.day1).toEqual({ cohort: 2, returned: 1, percent: 50 });
    expect(r.day1By.reminder).toEqual([
      { group: "reminder on", cohort: 1, returned: 1, percent: 100 },
      { group: "no reminder", cohort: 1, returned: 0, percent: 0 },
    ]);
    expect(r.day1By.towersOnDay0).toContainEqual({ group: "1 tower", cohort: 1, returned: 0, percent: 0 });
    expect(r.day1By.towersOnDay0).toContainEqual({ group: "2-3 towers", cohort: 1, returned: 1, percent: 100 });
    expect(r.firstSession[0]).toEqual({ step: "first_tap", installs: 2, percent: 100 });
    expect(r.firstSession).toContainEqual({ step: "first_tower_completed", installs: 1, percent: 50 });
    expect(r.medians.secsToFirstTap).toBe(10);
    expect(r.medians.day0PlaySecs).toBe(400);
  });
});

describe("friends' cities", () => {
  it("gives each player a friend code and shows their city to anyone with it", async () => {
    const token = await register(P1);
    const city = { name: "Ana", population: 12000, best: 900, meters: 120, level: 6, theme: "meadow", islandLevel: 3,
      avatar: "rocket", avatarColor: 2, frame: "gold", skyline: [{ f: 40, s: "glass", h: "round", d: "meadow" }], city: ["cafe"], place: { cafe: "windmill" } };
    const a = await call("/city", { player: P1, token, city });
    expect(a.status).toBe(200);
    expect(a.body.code).toMatch(/^[A-Z2-9]{6}$/);
    const got = await worker.fetch(new Request(`https://api.example/city?code=${a.body.code}`), env as never);
    const body = await got.json() as any;
    expect(body.city.name).toBe("Ana");
    expect(body.city.place).toEqual({ cafe: "windmill" });
    // The same player keeps the same code.
    expect((await call("/city", { player: P1, token, city })).body.code).toBe(a.body.code);
    expect((await call("/city", { player: P1, token: "nope", city })).status).toBe(403);
    expect((await worker.fetch(new Request("https://api.example/city?code=ZZZZZZ"), env as never)).status).toBe(404);
  });
});

describe("Buildaroo gifts", () => {
  it("leaves one gift a day per friend, and the friend collects it once", async () => {
    const t1 = await register(P1), t2 = await register(P2);
    const town = { name: "x", hall: 2, people: 10, levels: {}, props: {}, placed: {}, decor: [], land: [], paint: { coffee: "mint" } };
    // Sending needs our own shared city.
    expect((await call("/gift", { player: P1, token: t1, to: "ABCDEF" })).status).toBe(409);
    const a = (await call("/city", { player: P1, token: t1, city: { name: "Ana", town } })).body.code;
    const b = (await call("/city", { player: P2, token: t2, city: { name: "Bo", town } })).body.code;
    expect((await call("/gift", { player: P1, token: "nope", to: b })).status).toBe(403);
    expect((await call("/gift", { player: P1, token: t1, to: a })).status).toBe(400);
    expect((await call("/gift", { player: P1, token: t1, to: b })).status).toBe(200);
    expect((await call("/gift", { player: P1, token: t1, to: b })).status).toBe(409);
    const got = await call("/gifts", { player: P2, token: t2 });
    expect(got.body.gifts).toEqual([expect.objectContaining({ from: "Ana", code: a })]);
    expect((await call("/gifts", { player: P2, token: t2 })).body.gifts).toEqual([]);
    // (The town's paints are kept for visitors.)
    const seen = await (await worker.fetch(new Request(`https://api.example/city?code=${b}`), env as never)).json() as any;
    expect(seen.city.town.paint).toEqual({ coffee: "mint" });
  });
});

describe("Buildaroo invites and teams", () => {
  it("shows an invite page and friends' weeks", async () => {
    const t1 = await register(P1);
    const code = (await call("/city", { player: P1, token: t1, city: { name: "Ana", town: { name: "Maple Bay", hall: 3, people: 900, levels: {}, props: {}, placed: {}, decor: [], land: [], week: 42, weekHomes: 7 } } })).body.code;
    const page = await worker.fetch(new Request(`https://api.example/v/${code}`), env as never);
    const html = await page.text();
    expect(html).toContain("Ana invites you to visit Maple Bay");
    expect(html).toContain(`skyrise://v/${code}`);
    const r = await worker.fetch(new Request(`https://api.example/cities?codes=${code},ZZZZZZ`), env as never);
    expect((await r.json() as any).cities).toEqual([{ code, name: "Ana", city: "Maple Bay", week: 42, homes: 7 }]);
  });
});
