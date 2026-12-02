import type { SpireNow } from "./logic/spire";
import type { ContestBoard, ContestReward } from "./logic/contest";
// Leaderboards. Two kinds:
//
// - Worldwide (the apps and the website, once SERVER_URL is set): each Classic or Daily
//   tower is sent to the Skyrise server as its seed and taps. The server replays it with
//   the same rules and ranks the score it computes, so a made-up score can't get in.
// - Friends (the shared claude.ai page): each player writes one document (`lb/<id>`) with
//   today's Daily score, their best tower, this week's league points and their streak.
//
// Anywhere else the leaderboard is hidden.
import { cleanPace } from "./logic/ghost";
import { SERVER_URL } from "./data/server";
import type { RunRecord } from "./logic/replay";
import type { SaveData } from "./logic/save";
import { newPlayerId } from "./logic/premium";

/** Just the parts of the claude.ai page runtime this file uses. */
interface Snap { id: string; data(): Record<string, unknown> | undefined }
interface DocRef { set(data: Record<string, unknown>): Promise<void> }
interface Coll { limit(n: number): Coll; onSnapshot(next: (s: { docs: Snap[] }) => void, error?: (e: { code: string }) => void): () => void }
interface Db { doc(path: string): DocRef; collection(path: string): Coll }
interface Profile { name: string; avatarUrl: string; isMe: boolean }
interface User {
  id(): Promise<string | null>;
  can(name: string): Promise<boolean | null>;
  profiles(ids: string[]): Promise<Record<string, Profile>>;
}
type Runtime = { use(name: string): Promise<unknown> };

/** A friends-board entry from the claude.ai page. */
export interface Entry {
  id: string;
  nick: string;
  dailyDay: number;
  dailyScore: number;
  best: number;
  bestMeters: number;
  week: number;
  weekPoints: number;
  streak: number;
}

export type Tab = "daily" | "week" | "best";

/** One line on a leaderboard, whichever kind. */
export interface Row {
  id: string;
  rank: number;
  name: string;
  level?: number;
  value: number;
  unit: "people" | "pts";
  streak?: number;
  me: boolean;
}

export interface Board { rows: Row[]; me: Row | null; total: number }

/** What a friend sees of your city (the server checks and caps every field). */
export interface FriendCity {
  name: string; population: number; best: number; meters: number; level: number;
  theme: string; islandLevel: number; avatar: string; avatarColor: number; frame: string;
  skyline: { f: number; s: string; h: string; d: string }[]; city: string[]; place: Record<string, string>;
  /** Buildaroo: the town itself (what a visit shows, and what the city board ranks). */
  town?: FriendTown;
}
export interface FriendTown {
  name: string; hall: number; people: number;
  levels: Record<string, number>; props: Record<string, number>; placed: Record<string, string>;
  decor: string[]; land: string[];
  /** Each business's paint (logic/paint.ts); missing from towns shared before paints. */
  paint?: Record<string, string>;
  /** The week (data/events weekIndex) and homes built or grown in it, for friend teams. */
  week?: number; weekHomes?: number;
}
/** A friend's week, for the friend team. */
export interface TeamMate { code: string; name: string; city: string; week: number; homes: number }
/** A line on Buildaroo's city board. */
export interface CityRow { rank: number; code: string; name: string; city: string; people: number; hall: number; avatar: string; avatarColor: number; frame: string }

const num = (v: unknown, max = 1e9) => (typeof v === "number" && Number.isFinite(v) ? Math.max(0, Math.min(max, Math.floor(v))) : 0);
const API = SERVER_URL.replace(/\/$/, "");
const JSON_HEADERS = { "content-type": "application/json" };

/** 12 letters and digits without look-alikes (no 0, O, 1, I), shown as XXXX-XXXX-XXXX. */
export function newRecoveryCode(): string {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(12);
  globalThis.crypto.getRandomValues(bytes);
  return [...bytes].map(b => abc[b % abc.length]).join("");
}

export const formatRecoveryCode = (c: string): string => c.replace(/(.{4})(?=.)/g, "$1-");

/** Retries that wait longer after each failure: 20 s, 40 s, 80 s... up to `cap` (10 min). */
export class Backoff {
  private fails = 0;
  private until = 0;
  constructor(private readonly base = 20e3, private readonly cap = 10 * 60e3, private readonly clock = () => Date.now()) {}
  /** May we try now? */
  ready(): boolean { return this.clock() >= this.until; }
  /** The wait after `n` failures in a row (ms). */
  delay(n = this.fails): number { return n <= 0 ? 0 : Math.min(this.cap, this.base * 2 ** (n - 1)); }
  fail(): void { this.fails++; this.until = this.clock() + this.delay(); }
  ok(): void { this.fails = 0; this.until = 0; }
}

export class Online {
  /** The leaderboard can be shown. */
  ready = false;
  /** "global" for the worldwide server, "friends" for the claude.ai page. */
  kind: "global" | "friends" | null = null;
  /** This player can post scores (false for view-only people on the share). */
  canPost = true;
  me: string | null = null;
  /** No answer from the server or store yet after a while. */
  stale = false;
  onChange: () => void = () => {};
  /** Players this person blocked: their names show as "Hidden player". */
  blocked = new Set<string>();
  /** The ranks from the last tower sent to the worldwide server. */
  lastRanks: { daily?: number; week?: number; all?: number } | null = null;
  private entries: Entry[] = [];
  private db: Db | null = null;
  private user: User | null = null;
  private writing: Promise<void> = Promise.resolve();
  private cache = new Map<string, { at: number; board: Board }>();

  /** The player id changed (a fresh id, or progress loaded from another device). */
  adopt(playerId: string, blocked?: string[]): void {
    if (this.kind !== "global" || !playerId) return;
    this.me = playerId;
    this.cache.clear();
    if (blocked) this.blocked = new Set(blocked);
  }

  async init(playerId: string): Promise<void> {
    const rt = (window as unknown as { claude?: Runtime }).claude;
    if (rt?.use) { await this.initFriends(rt); return; }
    if (!API || !playerId) return;
    this.kind = "global";
    this.me = playerId;
    this.ready = true;
    this.onChange();
  }

  private async initFriends(rt: Runtime): Promise<void> {
    const [db, user] = await Promise.all([rt.use("db"), rt.use("user")]) as [Db | null, User | null];
    if (!db || !user) return;
    this.me = await user.id();
    if (!this.me) return;
    this.db = db;
    this.user = user;
    this.kind = "friends";
    this.canPost = (await user.can("data.write")) !== false;
    this.ready = true;
    // One subscription for the whole page; views are derived from it.
    const timer = setTimeout(() => { this.stale = true; this.onChange(); }, 10000);
    db.collection("lb").limit(500).onSnapshot(snap => {
      clearTimeout(timer);
      this.stale = false;
      this.entries = snap.docs.map(d => this.parse(d)).filter((e): e is Entry => !!e);
      this.onChange();
    }, () => {
      clearTimeout(timer);
      this.ready = false;
      this.onChange();
    });
    this.onChange();
  }

  /** Shared data is other people's input: keep only well-formed fields. */
  private parse(d: Snap): Entry | null {
    const x = d.data();
    if (!x) return null;
    return {
      id: d.id,
      nick: typeof x.nick === "string" ? x.nick.slice(0, 16) : "",
      dailyDay: num(x.dailyDay), dailyScore: num(x.dailyScore), best: num(x.best), bestMeters: num(x.bestMeters),
      week: typeof x.week === "number" && Number.isFinite(x.week) ? Math.floor(x.week) : -1, weekPoints: num(x.weekPoints), streak: num(x.streak, 10000),
    };
  }

  // ---------- Posting ----------

  /** Friends board: posts this player's numbers after a tower or a name change. */
  post(save: SaveData, today: number, streak: number): void {
    if (this.kind !== "friends" || !this.canPost || !this.db || !this.me) return;
    const body = {
      nick: save.nickname,
      dailyDay: save.daily.day === today ? today : 0,
      dailyScore: save.daily.day === today ? save.daily.best : 0,
      best: save.best,
      bestMeters: save.bestMeters,
      week: save.league.week,
      weekPoints: save.league.points,
      streak,
    };
    const ref = this.db.doc(`lb/${this.me}`);
    this.writing = this.writing.then(() => ref.set(body)).catch((e: { code?: string }) => {
      // View-only people can read but not post: show the board without their row.
      if (e?.code === "invalid_argument") { this.canPost = false; this.onChange(); }
    });
  }

  // ---------- Friends ----------

  /** Shares a snapshot of this player's city and returns their friend code (or "" offline). */
  async shareCity(save: SaveData, persist: () => void, city: FriendCity): Promise<string> {
    if (this.kind !== "global" || !save.playerId) return "";
    try {
      if (!(await this.ensureAccount(save, persist))) return "";
      const res = await fetch(`${API}/city`, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ player: save.playerId, token: save.onlineToken, city }) });
      if (!res.ok) return "";
      const got = await res.json() as { code?: string; week?: { week?: number; score?: number } };
      const code = String(got.code ?? "");
      if (code && code !== save.friendCode) { save.friendCode = code; persist(); }
      if (got.week && Number.isFinite(got.week.week) && Number.isFinite(got.week.score)) this.cityWeekScore = { week: Number(got.week.week), score: Math.max(0, Math.floor(Number(got.week.score))) };
      return code;
    } catch { return ""; }
  }

  /** This week's contest score, as the server counted it at the last share (logic/contest.ts). */
  cityWeekScore: { week: number; score: number } | null = null;

  /** Buildaroo's weekly contest board (undefined when offline). */
  async cityWeek(player: string): Promise<ContestBoard | undefined> {
    if (this.kind !== "global") return undefined;
    try {
      const res = await fetch(`${API}/cityweek${player ? `?player=${encodeURIComponent(player)}` : ""}`);
      if (!res.ok) return undefined;
      const b = await res.json() as Partial<ContestBoard>;
      return { week: Number(b.week) || 0, endsIn: Number(b.endsIn) || 0, total: Number(b.total) || 0, rows: Array.isArray(b.rows) ? b.rows : [], me: b.me ?? null };
    } catch { return undefined; }
  }

  /** The weekly contest's prizes for finished weeks (each paid once by the server; undefined offline). */
  async claimCityWeek(save: SaveData, persist: () => void): Promise<ContestReward[] | undefined> {
    if (this.kind !== "global" || !save.playerId) return undefined;
    try {
      if (!(await this.ensureAccount(save, persist))) return undefined;
      const res = await fetch(`${API}/cityweek/claim`, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ player: save.playerId, token: save.onlineToken }) });
      if (!res.ok) return undefined;
      const list = ((await res.json()) as { rewards?: ContestReward[] }).rewards;
      return Array.isArray(list) ? list.filter(r => Number.isInteger(r?.week)) : [];
    } catch { return undefined; }
  }

  /** Buildaroo's city board: the biggest shared cities (undefined when offline). */
  async cityBoard(by: "people" | "hall" = "people"): Promise<CityRow[] | undefined> {
    if (this.kind !== "global") return undefined;
    try {
      const res = await fetch(`${API}/cityboard?by=${by}`);
      if (!res.ok) return undefined;
      return ((await res.json()) as { rows?: CityRow[] }).rows ?? [];
    } catch { return undefined; }
  }

  /** A friend's city by their code: null if there's no such code, undefined if offline. */
  async friendCity(code: string): Promise<FriendCity | null | undefined> {
    if (this.kind !== "global") return undefined;
    try {
      const res = await fetch(`${API}/city?code=${encodeURIComponent(code)}`);
      if (res.status === 404) return null;
      if (!res.ok) return undefined;
      return (await res.json() as { city: FriendCity }).city;
    } catch { return undefined; }
  }

  /** Friends' names and homes this week (undefined when offline). */
  async teamMates(codes: string[]): Promise<TeamMate[] | undefined> {
    if (this.kind !== "global") return undefined;
    if (!codes.length) return [];
    try {
      const res = await fetch(`${API}/cities?codes=${codes.slice(0, 30).map(encodeURIComponent).join(",")}`);
      if (!res.ok) return undefined;
      return ((await res.json()) as { cities?: TeamMate[] }).cities ?? [];
    } catch { return undefined; }
  }

  /** The link that invites a friend to visit this city (its page opens the game). */
  inviteUrl(code: string): string { return this.kind === "global" && code ? `${API}/v/${code}` : ""; }

  /** Leaves a gift in a friend's city (one a day per friend). Needs our own city shared. */
  async sendGift(save: SaveData, persist: () => void, to: string): Promise<"ok" | "already" | "offline" | "error"> {
    if (this.kind !== "global" || !save.playerId) return "offline";
    try {
      if (!(await this.ensureAccount(save, persist))) return "offline";
      const post = () => fetch(`${API}/gift`, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ player: save.playerId, token: save.onlineToken, to }) });
      let res = await post();
      // (Our city isn't shared yet: the caller shares it, then we try once more.)
      if (res.status === 409) {
        const why = String(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "");
        if (why.startsWith("already")) return "already";
        return "error";
      }
      if (!res.ok) { res = await post(); if (!res.ok) return "error"; }
      return "ok";
    } catch { return "offline"; }
  }

  /** Collects the gifts friends left (each is removed from the server once collected). */
  async collectGifts(save: SaveData): Promise<{ from: string }[]> {
    if (this.kind !== "global" || !save.playerId || !save.onlineToken) return [];
    try {
      const res = await fetch(`${API}/gifts`, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ player: save.playerId, token: save.onlineToken }) });
      if (!res.ok) return [];
      const list = ((await res.json()) as { gifts?: { from?: unknown }[] }).gifts ?? [];
      return list.slice(0, 50).map(g => ({ from: String(g.from ?? "").slice(0, 24) }));
    } catch { return []; }
  }

  /** Registers this player with the server the first time (and sets a recovery code).
   *  Returns false if the server can't be reached. */
  private async ensureAccount(save: SaveData, persist: () => void): Promise<boolean> {
    if (!save.onlineToken) {
      // (Offline, or the server is down: wait longer after each failure, up to ten minutes,
      // instead of asking again every few seconds.)
      if (!this.signUp.ready()) return false;
      try {
        let res = await fetch(`${API}/players`, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ player: save.playerId }) });
        if (res.status === 409) {
          // This id was registered but the reply never arrived (or another device took it
          // over). Start over with a fresh id instead of being locked out for good.
          save.playerId = newPlayerId();
          save.recoveryCode = "";
          res = await fetch(`${API}/players`, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ player: save.playerId }) });
        }
        if (!res.ok) { this.signUp.fail(); return false; }
        save.onlineToken = String((await res.json() as { token?: string }).token ?? "");
      } catch (e) { this.signUp.fail(); throw e; }
      this.signUp.ok();
      persist();
    }
    if (!save.recoveryCode && this.recovery.ready()) {
      const code = newRecoveryCode();
      try {
        const res = await fetch(`${API}/recovery`, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ player: save.playerId, token: save.onlineToken, code }) });
        if (!res.ok) { this.recovery.fail(); return true; }
      } catch { this.recovery.fail(); return true; }
      this.recovery.ok();
      save.recoveryCode = code;
      persist();
    }
    return true;
  }
  private readonly signUp = new Backoff();
  private readonly recovery = new Backoff();

  /** Worldwide board: sends a finished Classic or Daily tower, or keeps it for later if
   *  there's no connection. */
  async submit(save: SaveData, rec: RunRecord, persist: () => void): Promise<void> {
    // Ranks shown on the results card must belong to this tower, never an older one.
    this.lastRanks = null;
    if (this.kind !== "global" || (rec.mode !== "classic" && rec.mode !== "daily") || !rec.log.length) return;
    save.pendingRuns.push(rec);
    if (save.pendingRuns.length > 5) save.pendingRuns.splice(0, save.pendingRuns.length - 5);
    persist();
    await this.flush(save, persist, rec);
  }

  private flushing = false;

  /** Sends any towers waiting to be ranked. `current` is the one just built, whose ranks
   *  are shown on the game-over card. */
  async flush(save: SaveData, persist: () => void, current?: RunRecord): Promise<void> {
    if (this.kind !== "global" || this.flushing || !save.pendingRuns.length) return;
    this.flushing = true;
    try {
      if (!(await this.ensureAccount(save, persist))) { this.stale = true; return; }
      // A tower that used boosts is only ranked if the server's copy of the save shows
      // the boosts it took (see "Boosts" in server/worker.js), so send the save first.
      if ((save.pendingRuns as RunRecord[]).some(r => r.boosts?.rewind || r.boosts?.gold)) {
        const synced = await this.sendSave(save);
        if (synced === "later") { setTimeout(() => void this.flush(save, persist), 6000); return; }
      }
      while (save.pendingRuns.length) {
        const rec = save.pendingRuns[0] as RunRecord;
        const res = await fetch(`${API}/runs`, {
          method: "POST",
          headers: JSON_HEADERS,
          body: JSON.stringify({ player: save.playerId, token: save.onlineToken, name: save.nickname, level: save.profile.level, record: rec }),
        });
        // Too fast, or a hiccup on the server: keep the tower and try again later.
        if (res.status === 429 || res.status >= 500) { setTimeout(() => void this.flush(save, persist), res.status === 429 ? 6000 : 60000); break; }
        if (res.status === 403) {
          // This device's sign-in was replaced (restored on another phone): get a fresh
          // one, and the queued towers go up with it next time.
          save.onlineToken = "";
          save.playerId = newPlayerId();
          this.adopt(save.playerId);
          save.recoveryCode = "";
          persist();
          setTimeout(() => void this.flush(save, persist), 3000);
          break;
        }
        // Anything else is final: ranked, or refused as invalid.
        save.pendingRuns.shift();
        persist();
        if (res.ok) {
          const ranks = (await res.json() as { ranks?: Online["lastRanks"] }).ranks ?? null;
          if (rec === current) this.lastRanks = ranks;
          this.cache.clear();
        }
      }
      this.stale = false;
      const today = current?.day, week = current?.week;
      if (today !== undefined && week !== undefined) void this.board("daily", today, week).then(() => this.onChange());
      this.onChange();
    } catch {
      // Offline: the towers stay queued for next time.
      this.stale = true;
    } finally {
      this.flushing = false;
    }
  }

  private lastBackup = "";

  /** Backs up the save to the server (only when it changed). */
  async backup(save: SaveData, persist: () => void, worth = save.profile.towers > 0 || save.crystals > 0): Promise<void> {
    // Nothing worth keeping before the player has started (a tower, crystals, or a city).
    if (this.kind !== "global" || !save.playerId || !worth) return;
    try {
      if (!(await this.ensureAccount(save, persist))) return;
      await this.sendSave(save);
    } catch { /* offline: next time */ }
  }

  /** Posts the save to the server unless it already has this exact copy. "later" means
   *  the server asked to wait (or had a hiccup). Needs an account; throws when offline. */
  private async sendSave(save: SaveData): Promise<"ok" | "later" | "failed"> {
    // The token and queue stay on this device; a restore makes new ones. The boosts the
    // queued towers used go along, so the server can tell they were the player's own.
    const queued = { rewind: [] as string[], gold: [] as string[] };
    for (const r of save.pendingRuns as RunRecord[]) {
      if (r.boosts?.rewind) queued.rewind.push(`${r.week}:${r.seed}`);
      if (r.boosts?.gold) queued.gold.push(`${r.week}:${r.seed}`);
    }
    const data = JSON.stringify({ ...save, onlineToken: "", pendingRuns: [], queuedBoosts: queued });
    if (data === this.lastBackup) return "ok";
    const res = await fetch(`${API}/save`, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ player: save.playerId, token: save.onlineToken, data }) });
    if (res.ok) { this.lastBackup = data; return "ok"; }
    return res.status === 429 || res.status >= 500 ? "later" : "failed";
  }

  /** Gets a player back from their recovery code: their id, a new token and their save. */
  async restore(code: string): Promise<{ player: string; token: string; data: string | null } | "bad" | "offline"> {
    if (this.kind !== "global") return "offline";
    try {
      const res = await fetch(`${API}/restore`, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ code }) });
      if (res.status === 404 || res.status === 400) return "bad";
      if (!res.ok) return "offline";
      return await res.json() as { player: string; token: string; data: string | null };
    } catch {
      return "offline";
    }
  }

  /** Reports a leaderboard name. */
  async report(save: SaveData, target: string, persist: () => void): Promise<boolean> {
    if (this.kind !== "global") return false;
    try {
      if (!(await this.ensureAccount(save, persist))) return false;
      this.cache.clear();
      const res = await fetch(`${API}/report`, { method: "POST", headers: JSON_HEADERS, body: JSON.stringify({ player: save.playerId, token: save.onlineToken, target }) });
      return res.ok;
    } catch {
      return false;
    }
  }

  // ---------- Reading ----------

  /** Your final place on a past week's board: null if you weren't on it, undefined if the
   *  server couldn't be reached (try again later). */
  async weekResult(week: number): Promise<{ rank: number; total: number } | null | undefined> {
    if (this.kind !== "global" || !this.me) return undefined;
    try {
      const res = await fetch(`${API}/board?board=week&period=${week}&player=${encodeURIComponent(this.me)}`);
      if (!res.ok) return undefined;
      const body = await res.json() as { me?: { rank?: number } | null; total?: number };
      const rank = num(body.me?.rank);
      return rank ? { rank, total: Math.max(rank, num(body.total)) } : null;
    } catch {
      return undefined;
    }
  }

  /** This week's Community Spire (null when it can't be reached, or the server doesn't
   *  have it yet: the game then simply doesn't show it). */
  async spire(): Promise<SpireNow | null> {
    if (this.kind !== "global") return null;
    try {
      const res = await fetch(`${API}/spire?player=${encodeURIComponent(this.me ?? "")}`);
      if (!res.ok) return null;
      const b = await res.json() as Partial<SpireNow>;
      if (typeof b.week !== "number" || typeof b.floors !== "number") return null;
      return { week: b.week, floors: num(b.floors), builders: num(b.builders), mine: num(b.mine) };
    } catch {
      return null;
    }
  }

  /** The ghost to race on a board: the player just above you, with their tower's pace. */
  async ghost(board: "week" | "daily", period: number): Promise<{ name: string; pace: number[] } | null> {
    if (this.kind !== "global" || !this.me) return null;
    try {
      const res = await fetch(`${API}/ghost?board=${board}&period=${period}&player=${encodeURIComponent(this.me)}`);
      if (!res.ok) return null;
      const g = (await res.json() as { ghost?: { id?: unknown; name?: unknown; pace?: unknown } | null }).ghost;
      if (!g) return null;
      const pace = cleanPace(g.pace);
      const name = String(g.name ?? "").slice(0, 16);
      return pace.length >= 3 && name && !this.blocked.has(String(g.id)) ? { name, pace } : null;
    } catch {
      return null;
    }
  }

  /** A leaderboard to show. Worldwide boards are fetched (and kept for 30 seconds). */
  async board(tab: Tab, today: number, week: number): Promise<Board> {
    if (this.kind === "friends") return this.friendsBoard(tab, today, week);
    if (this.kind !== "global") return { rows: [], me: null, total: 0 };
    const board = tab === "best" ? "all" : tab, period = tab === "daily" ? today : tab === "week" ? week : 0;
    const key = `${board}:${period}`, hit = this.cache.get(key);
    if (hit && Date.now() - hit.at < 30_000) return hit.board;
    try {
      const res = await fetch(`${API}/board?board=${board}&period=${period}&player=${encodeURIComponent(this.me ?? "")}`);
      if (!res.ok) throw new Error(String(res.status));
      const body = await res.json() as { top?: unknown[]; me?: { rank?: number; score?: number } | null; total?: number };
      const rows: Row[] = (Array.isArray(body.top) ? body.top : []).map(x => {
        const r = x as Record<string, unknown>;
        return {
          id: String(r.id ?? ""), rank: num(r.rank),
          name: this.blocked.has(String(r.id)) ? "Hidden player" : String(r.name ?? "Builder").slice(0, 16),
          level: num(r.level, 999), value: num(r.score), unit: "people" as const, me: r.id === this.me,
        };
      });
      const meRank = body.me?.rank;
      const me: Row | null = meRank
        ? rows.find(r => r.me) ?? { id: this.me ?? "", rank: num(meRank), name: "You", value: num(body.me?.score), unit: "people", me: true }
        : null;
      const out = { rows, me, total: num(body.total) };
      this.stale = false;
      this.cache.set(key, { at: Date.now(), board: out });
      return out;
    } catch {
      this.stale = true;
      return hit?.board ?? { rows: [], me: null, total: 0 };
    }
  }

  private async friendsBoard(tab: Tab, today: number, week: number): Promise<Board> {
    const list = tab === "daily" ? this.entries.filter(e => e.dailyDay === today && e.dailyScore > 0).sort((a, b) => b.dailyScore - a.dailyScore)
      : tab === "week" ? this.entries.filter(e => e.week === week && e.weekPoints > 0).sort((a, b) => b.weekPoints - a.weekPoints)
      : this.entries.filter(e => e.best > 0).sort((a, b) => b.best - a.best);
    const ids = list.slice(0, 100).map(e => e.id);
    const ps = this.user ? await this.user.profiles(ids) : {};
    const rows: Row[] = list.slice(0, 100).map((e, i) => ({
      id: e.id, rank: i + 1,
      name: e.nick || ps[e.id]?.name || (e.id === this.me ? "You" : "Builder"),
      value: tab === "daily" ? e.dailyScore : tab === "week" ? e.weekPoints : e.best,
      unit: tab === "week" ? "pts" : "people", streak: e.streak, me: e.id === this.me,
    }));
    return { rows, me: rows.find(r => r.me) ?? null, total: list.length };
  }

  /** The player just above you in today's Daily, to chase (from what's already loaded). */
  rival(today: number, week: number): { id: string; name: string; gap: number; rank: number; of: number } | null {
    const board = this.kind === "friends" ? null : this.cache.get(`daily:${today}`)?.board;
    let rows: Row[], me: Row | null, total: number;
    if (this.kind === "friends") {
      const list = this.entries.filter(e => e.dailyDay === today && e.dailyScore > 0).sort((a, b) => b.dailyScore - a.dailyScore);
      rows = list.map((e, i) => ({ id: e.id, rank: i + 1, name: e.nick || "Builder", value: e.dailyScore, unit: "people", me: e.id === this.me }));
      me = rows.find(r => r.me) ?? null;
      total = rows.length;
    } else {
      if (!board) { void this.board("daily", today, week).then(b => { if (b.rows.length) this.onChange(); }); return null; }
      ({ rows, me, total } = board);
    }
    if (!rows.length || (rows.length === 1 && rows[0].me)) return null;
    if (!me) return { id: rows[0].id, name: rows[0].name, gap: rows[0].value + 1, rank: 0, of: total };
    if (me.rank <= 1) return null;
    const above = rows[Math.min(me.rank, rows.length) - 2];
    return above ? { id: above.id, name: above.name, gap: above.value - me.value + 1, rank: me.rank, of: total } : null;
  }

  /** Your place on today's Daily, if known. */
  dailyPlace(today: number, myBest: number): { rank: number; of: number } | null {
    if (this.kind === "global") {
      const b = this.cache.get(`daily:${today}`)?.board;
      return this.lastRanks?.daily ? { rank: this.lastRanks.daily, of: Math.max(b?.total ?? 0, this.lastRanks.daily) } : null;
    }
    if (this.kind !== "friends") return null;
    const others = this.entries.filter(e => e.id !== this.me && e.dailyDay === today && e.dailyScore > 0);
    return others.length ? { rank: others.filter(e => e.dailyScore > myBest).length + 1, of: others.length + 1 } : null;
  }

  /** Display names for friends-board players (used for the rival line). */
  async names(ids: string[]): Promise<Record<string, string>> {
    const out: Record<string, string> = {};
    const ps = this.user ? await this.user.profiles(ids) : {};
    for (const id of ids) out[id] = this.entries.find(x => x.id === id)?.nick || ps[id]?.name || "Builder";
    return out;
  }
}
