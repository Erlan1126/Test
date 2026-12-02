// Buildaroo's weekly contest on the server: growth since Monday, clamped jumps, the board,
// and each finished week's prize paid once. The database is a real SQLite (node:sqlite)
// behind a small stand-in for Cloudflare D1, set up from server/schema.sql.
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it, vi } from "vitest";
import worker from "../server/worker.js";
import { CONTEST_PER_MIN, CONTEST_SLACK, contestDelta, contestPrize, contestWeek } from "../src/logic/contest";

/** Just enough of D1: prepare → bind → first / all / run, and batch. */
function d1() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../server/schema.sql", import.meta.url), "utf8"));
  const stmt = (sql, args = []) => ({
    bind: (...a) => stmt(sql, a),
    first: async () => db.prepare(sql).get(...args) ?? null,
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    run: async () => { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes) } }; },
  });
  return { prepare: sql => stmt(sql), batch: async list => Promise.all(list.map(s => s.run())), raw: db };
}

const MON = Date.UTC(2026, 10, 30); // a Monday, 00:00 UTC
const H = 3600e3;
const env = () => ({ DB: d1(), ALLOWED_ORIGINS: "" });
const call = (e, path, body) => worker.fetch(new Request(`https://srv.example${path}`, body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : undefined), e);

async function join(e, n) {
  const player = `player-${String(n).padStart(4, "0")}-abcd`;
  const { token } = await (await call(e, "/players", { player })).json();
  return { player, token };
}
const town = (name, people) => ({ name, avatar: "star", town: { name: `${name} Bay`, hall: 4, people, levels: {}, props: {}, placed: {}, decor: [], land: [] } });
async function share(e, p, name, people) { return (await call(e, "/city", { ...p, city: town(name, people) })).json(); }

afterEach(() => vi.useRealTimers());

describe("contest rules", () => {
  it("pays the top 10% and the top half", () => {
    expect(contestPrize(1, 1)).toBe(10);
    expect(contestPrize(10, 100)).toBe(10);
    expect(contestPrize(11, 100)).toBe(4);
    expect(contestPrize(50, 100)).toBe(4);
    expect(contestPrize(51, 100)).toBe(0);
    expect(contestPrize(0, 10)).toBe(0);
    expect(contestPrize(5, 3)).toBe(0);
  });
  it("clamps growth to what a city can do in the time between shares", () => {
    expect(contestDelta(100, 300, 60e3)).toBe(200);
    expect(contestDelta(0, 1e6, 60e3)).toBe(CONTEST_SLACK + CONTEST_PER_MIN);
    expect(contestDelta(500, 400, H)).toBe(0);
    expect(contestDelta(0, NaN, H)).toBe(0);
  });
  it("starts weeks on Monday, UTC", () => {
    const w = contestWeek(MON + 5 * H);
    expect(w.start).toBe(MON);
    expect(w.endsIn).toBe(7 * 24 * H - 5 * H);
    expect(contestWeek(MON - 1).week).toBe(w.week - 1);
  });
});

describe("weekly contest server", () => {
  it("counts growth since the last share, clamps impossible jumps and ranks the week", async () => {
    vi.useFakeTimers();
    const e = env();
    vi.setSystemTime(MON + H);
    const a = await join(e, 1), b = await join(e, 2), c = await join(e, 3);
    // First shares: brand-new players start at 0.
    expect((await share(e, a, "Ann", 1000)).week.score).toBe(0);
    await share(e, b, "Bob", 50);
    await share(e, c, "Cat", 20);
    vi.setSystemTime(MON + 2 * H);
    expect((await share(e, a, "Ann", 1600)).week.score).toBe(600);
    expect((await share(e, b, "Bob", 1050)).week.score).toBe(1000);
    // Made up: a million people an hour later only counts as far as an hour's growth.
    vi.setSystemTime(MON + 3 * H);
    expect((await share(e, c, "Cat", 1e6)).week.score).toBe(CONTEST_SLACK + 2 * 60 * CONTEST_PER_MIN);
    const board = await (await call(e, `/cityweek?player=${a.player}`)).json();
    expect(board.total).toBe(3);
    expect(board.rows.map(r => r.name)).toEqual(["Cat", "Bob", "Ann"]);
    expect(board.rows[1]).toMatchObject({ rank: 2, city: "Bob Bay", hall: 4, score: 1000 });
    expect(board.me).toEqual({ rank: 3, score: 600 });
    expect(board.endsIn).toBe(7 * 24 * H - 3 * H);
    // A town that shrank (an old save) loses nothing and gains nothing.
    vi.setSystemTime(MON + 4 * H);
    expect((await share(e, a, "Ann", 900)).week.score).toBe(600);
  });

  it("pays a finished week's prize once, and carries the weekend's growth into the new week", async () => {
    vi.useFakeTimers();
    const e = env();
    vi.setSystemTime(MON + H);
    const players = [];
    for (let i = 0; i < 4; i++) { const p = await join(e, 10 + i); players.push(p); await share(e, p, `P${i}`, 0); }
    vi.setSystemTime(MON + 3 * H);
    for (let i = 0; i < 4; i++) await share(e, players[i], `P${i}`, 100 * (i + 1));
    // Not over yet: nothing to collect.
    expect((await (await call(e, "/cityweek/claim", players[3])).json()).rewards).toEqual([]);
    // The next week.
    vi.setSystemTime(MON + 7 * 24 * H + 2 * H);
    const won = (await (await call(e, "/cityweek/claim", players[3])).json()).rewards;
    expect(won).toEqual([{ week: contestWeek(MON).week, rank: 1, total: 4, score: 400, crystals: 10 }]);
    expect((await (await call(e, "/cityweek/claim", players[3])).json()).rewards).toEqual([]);
    expect((await (await call(e, "/cityweek/claim", players[2])).json()).rewards[0]).toMatchObject({ rank: 2, crystals: 4 });
    expect((await (await call(e, "/cityweek/claim", players[0])).json()).rewards[0]).toMatchObject({ rank: 4, crystals: 0 });
    // Someone else's token can't collect.
    expect((await call(e, "/cityweek/claim", { player: players[1].player, token: players[0].token })).status).toBe(403);
    // The first share of the new week counts from the last one of the week before.
    expect((await share(e, players[1], "P1", 500)).week.score).toBe(300);
    const last = await (await call(e, `/cityweek?week=${contestWeek(MON).week}`)).json();
    expect(last.endsIn).toBe(0);
    expect(last.rows.length).toBe(4);
  });

  it("answers an empty board when nobody grew yet", async () => {
    const e = env();
    const board = await (await call(e, "/cityweek")).json();
    expect(board).toMatchObject({ total: 0, rows: [], me: null });
    expect(board.endsIn).toBeGreaterThan(0);
  });
});
