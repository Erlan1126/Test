// Skyrise server: one Cloudflare Worker for the online rankings and for selling Sky Crystal
// packs on the website. See README.md in this folder to deploy it.
//
// Rankings (D1 database bound as DB, tables in schema.sql):
//   POST /players        { player } -> { token }. Registers a new player once; the token is
//                        their private key for posting scores.
//   POST /runs           { player, token, name, level, record } -> { score, ranks }. The
//                        server replays the tower from its seed and taps (the same game
//                        rules as the app) and ranks the score it computes itself.
//   GET  /board          ?board=daily|week|all&period=<n>&player=<id> -> top 100 and your rank
//   POST /save           { player, token, data } backs up the player's save (and counts
//                        the boosts it shows, see "Boosts" below)
//   POST /recovery       { player, token, code } sets the player's recovery code
//   POST /restore        { code } -> { player, token, data } on a new device
//   POST /report         { player, token, target } reports a leaderboard name
//   POST /city           { player, token, city } shares a Buildaroo town (and adds its growth
//                        to the weekly contest) -> { code, week: { week, score } }
//   GET  /cityweek       ?player=<id>&week=<n> -> the weekly contest's top 50 and your rank
//   POST /cityweek/claim { player, token } -> { rewards } for finished weeks, each paid once
//
// Payments (website only; the phone apps sell packs through the App Store and Google Play):
//   POST /checkout       { product, player, returnUrl } -> { url } of a Stripe checkout page
//   POST /webhook        Stripe calls this when a payment completes (signature verified)
//   GET  /entitlements   ?player=<id> -> { purchases: [{ pack, tx }] } for this player;
//                        the game adds each tx's crystals once
//
// Settings (wrangler secrets / vars):
//   STRIPE_SECRET_KEY       sk_live_... (or sk_test_... while testing)
//   STRIPE_WEBHOOK_SECRET   whsec_... from the webhook you create in Stripe
//   ALLOWED_ORIGINS         comma-separated sites allowed to start a checkout,
//                           e.g. "https://yourname.itch.io,https://html-classic.itch.zone"
//   PRICE_<pack id>         the Stripe price id for each pack, e.g. PRICE_crystals_650
// Storage: a KV namespace bound as ENTITLEMENTS.
import { replayRun } from "../src/logic/replay";
import { RULES } from "../src/logic/sim";
import { dailySeed, dayNumber } from "../src/logic/rules";
import { weekIndex } from "../src/data/events";
import { MAX_BOOSTS } from "../src/data/shop";
import { spireAdd } from "../src/logic/spire";
import { CONTEST_KEEP_WEEKS, CONTEST_TOP, contestDelta, contestPrize, contestWeek } from "../src/logic/contest";

// Must match CRYSTAL_PACKS in src/data/premium.ts.
const PRODUCTS = ["crystals_200", "crystals_650", "crystals_1250", "crystals_2600", "crystals_8000", "crystals_14000"];
const PLAYER = /^[A-Za-z0-9-]{8,64}$/;
/** What /diag keeps: errors, frame rates, testers' notes from "Send feedback", and anonymous
 *  progress milestones (src/funnel.ts). */
const DIAG_KINDS = ["error", "perf", "feedback", "progress"];
/** Progress milestones: City Hall levels reached for the first time, and day 1/3/7 returns. */
const PROGRESS_HALL_MAX = 10;
const PROGRESS_DAYS = [1, 3, 7];
const PROGRESS_MSG = new Set([...Array.from({ length: PROGRESS_HALL_MAX }, (_, i) => `hall${i + 1}`), ...PROGRESS_DAYS.map(d => `day${d}`)]);
/** How many progress rows are kept (newest first); other machine reports keep 20,000 rows. */
const PROGRESS_KEEP = 200000;

/** A progress milestone as stored, or null when it isn't one we know (it's then dropped). */
function cleanProgress(it) {
  const msg = String(it?.msg ?? "");
  const install = String(it?.data?.install ?? "");
  if (!PROGRESS_MSG.has(msg) || !/^[A-Za-z0-9-]{8,40}$/.test(install)) return null;
  const day = Math.max(0, Math.min(10000, Math.floor(Number(it.data.day) || 0)));
  const data = { install, day };
  if (msg.startsWith("hall")) data.level = Number(msg.slice(4));
  if (it.data.late === true) data.late = true;
  return { kind: "progress", msg, data };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origin = request.headers.get("origin") ?? "";
    const allowed = (env.ALLOWED_ORIGINS ?? "").split(",").map(s => s.trim()).filter(Boolean);
    // Reading purchases is open to any copy of the game; starting a checkout isn't.
    const cors = url.pathname === "/entitlements" ? { "access-control-allow-origin": "*" } : allowed.includes(origin)
      ? { "access-control-allow-origin": origin, "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type", vary: "origin" }
      : {};
    const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...cors } });

    // The rankings are open to any game copy (the apps, the website); posting needs the
    // player's token instead.
    const open = { "access-control-allow-origin": "*", "access-control-allow-methods": "GET, POST, OPTIONS", "access-control-allow-headers": "content-type" };
    const ranked = ["/players", "/runs", "/board", "/ghost", "/save", "/recovery", "/restore", "/report", "/diag", "/diag/report", "/stats", "/stats/report", "/city", "/cities", "/cityboard", "/cityweek", "/cityweek/claim", "/gift", "/gifts", "/spire"].includes(url.pathname)
      || url.pathname === "/challenge" || url.pathname.startsWith("/challenge/") || url.pathname.startsWith("/c/") || url.pathname.startsWith("/v/");
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: ranked ? open : cors });

    try {
      if (ranked) {
        if (!env.DB) return Response.json({ error: "rankings not set up" }, { status: 503, headers: open });
        const res = await rankings(request, url, env, Date.now());
        for (const [k, v] of Object.entries(open)) res.headers.set(k, v);
        return res;
      }

      if (url.pathname === "/checkout" && request.method === "POST") {
        if (!cors["access-control-allow-origin"]) return json({ error: "origin not allowed" }, 403);
        const { product, player, returnUrl } = await request.json();
        const price = env[`PRICE_${product}`];
        if (!PRODUCTS.includes(product) || !price) return json({ error: "unknown product" }, 400);
        if (!PLAYER.test(player ?? "")) return json({ error: "bad player id" }, 400);
        const back = new URL(returnUrl);
        if (!allowed.includes(back.origin)) return json({ error: "return address not allowed" }, 400);
        const done = (state) => { const u = new URL(back); u.searchParams.set("purchase", state); return u.toString(); };

        const form = new URLSearchParams({
          mode: "payment",
          "line_items[0][price]": price,
          "line_items[0][quantity]": "1",
          success_url: done("success"),
          cancel_url: done("cancelled"),
          client_reference_id: player,
          "metadata[product]": product,
          "metadata[player]": player,
        });
        const res = await fetch("https://api.stripe.com/v1/checkout/sessions", {
          method: "POST",
          headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, "content-type": "application/x-www-form-urlencoded" },
          body: form,
        });
        const session = await res.json();
        if (!res.ok) return json({ error: "stripe error" }, 502);
        return json({ url: session.url });
      }

      if (url.pathname === "/webhook" && request.method === "POST") {
        const body = await request.text();
        if (!(await verifyStripe(body, request.headers.get("stripe-signature") ?? "", env.STRIPE_WEBHOOK_SECRET))) {
          return new Response("bad signature", { status: 400 });
        }
        const event = JSON.parse(body);
        if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
          const s = event.data.object;
          const { product, player } = s.metadata ?? {};
          if (s.payment_status === "paid" && PRODUCTS.includes(product) && PLAYER.test(player ?? "")) {
            const key = `player:${player}`;
            const list = JSON.parse((await env.ENTITLEMENTS.get(key)) ?? "[]");
            // Stripe can send the same event more than once; the session id keeps it single.
            if (!list.some(p => p.tx === `stripe:${s.id}`)) list.push({ pack: product, tx: `stripe:${s.id}` });
            await env.ENTITLEMENTS.put(key, JSON.stringify(list));
          }
        }
        return new Response("ok");
      }

      if (url.pathname === "/entitlements" && request.method === "GET") {
        const player = url.searchParams.get("player") ?? "";
        if (!PLAYER.test(player)) return json({ error: "bad player id" }, 400);
        if (!env.ENTITLEMENTS) return json({ purchases: [] });
        const list = JSON.parse((await env.ENTITLEMENTS.get(`player:${player}`)) ?? "[]");
        return json({ purchases: list.filter(p => p && typeof p.tx === "string") });
      }

      return json({ error: "not found" }, 404);
    } catch {
      return json({ error: "server error" }, 500);
    }
  },
};

/** Checks Stripe's webhook signature: HMAC-SHA256 of "<timestamp>.<body>", within 5 minutes. */
async function verifyStripe(body, header, secret) {
  if (!secret) return false;
  const parts = Object.fromEntries(header.split(",").map(kv => kv.split("=")));
  const t = Number(parts.t);
  const sigs = header.split(",").filter(kv => kv.startsWith("v1=")).map(kv => kv.slice(3));
  if (!t || !sigs.length || Math.abs(Date.now() / 1000 - t) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${body}`));
  const hex = [...new Uint8Array(mac)].map(b => b.toString(16).padStart(2, "0")).join("");
  return sigs.some(s => timingSafeEqual(s, hex));
}

function timingSafeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

// ---------- Rankings ----------

const BOARDS = ["daily", "week", "all"];
/** Recovery codes: 12 letters and digits without look-alikes (no 0, O, 1, I). */
const RECOVERY = /^[A-HJ-NP-Z2-9]{12}$/;
/** Cloud saves at most every few seconds per player. */
const SAVE_GAP_MS = 5000;
/** Reports from this many players hide a name. */
const HIDE_AFTER = 3;
/** At most one tower every few seconds per player. */
const RUN_GAP_MS = 4000;
/** Floors kept in a ghost. */
const MAX_GHOST = 1000;

async function rankings(request, url, env, now) {
  const db = env.DB;
  const json = (body, status = 200) => Response.json(body, { status });

  if (url.pathname === "/players" && request.method === "POST") {
    const { player } = await request.json();
    if (!PLAYER.test(player ?? "")) return json({ error: "bad player id" }, 400);
    const token = randomToken();
    const r = await db.prepare("INSERT OR IGNORE INTO players (id, token_hash, created) VALUES (?, ?, ?)")
      .bind(player, await sha256(token), now).run();
    // Each id registers once, so nobody else can take over a player's scores.
    if (!r.meta?.changes) return json({ error: "already registered" }, 409);
    return json({ token });
  }

  /** The player a request is from, if its token matches. */
  const auth = async (body) => {
    const { player, token } = body ?? {};
    if (!PLAYER.test(player ?? "") || typeof token !== "string") return null;
    const row = await db.prepare("SELECT token_hash, last_run FROM players WHERE id = ?").bind(player).first();
    return row && timingSafeEqual(row.token_hash, await sha256(token)) ? { id: player, ...row } : null;
  };

  if (url.pathname === "/save" && request.method === "POST") {
    const body = await request.json();
    const me = await auth(body);
    if (!me) return json({ error: "not allowed" }, 403);
    if (typeof body.data !== "string" || body.data.length > 200_000) return json({ error: "bad save" }, 400);
    const last = await db.prepare("SELECT updated FROM saves WHERE player = ?").bind(me.id).first();
    if (last && now - last.updated < SAVE_GAP_MS) return json({ error: "too fast" }, 429);
    await db.prepare("INSERT INTO saves (player, data, updated) VALUES (?, ?, ?) ON CONFLICT (player) DO UPDATE SET data = excluded.data, updated = excluded.updated")
      .bind(me.id, body.data, now).run();
    await creditBoosts(db, me.id, body.data);
    return json({ ok: true });
  }

  // Friends: a player shares a snapshot of their city under a short friend code.
  if (url.pathname === "/city" && request.method === "POST") {
    const body = await request.json().catch(() => null);
    const me = await auth(body);
    if (!me) return json({ error: "not allowed" }, 403);
    const city = cleanCity(body?.city);
    if (!city) return json({ error: "bad city" }, 400);
    const have = await db.prepare("SELECT code, at FROM cities WHERE player = ?").bind(me.id).first();
    if (have && now - have.at < 20_000) return json({ code: have.code });
    let code = have?.code;
    for (let i = 0; !code && i < 5; i++) {
      const c = friendCode();
      if (!(await db.prepare("SELECT 1 FROM cities WHERE code = ?").bind(c).first())) code = c;
    }
    if (!code) return json({ error: "try again" }, 503);
    await db.prepare("INSERT INTO cities (code, player, at, data) VALUES (?, ?, ?, ?) ON CONFLICT (player) DO UPDATE SET at = excluded.at, data = excluded.data")
      .bind(code, me.id, now, JSON.stringify(city)).run();
    // Buildaroo's weekly contest: the people this town gained since its last share count.
    const week = city.town ? await cityWeekAdd(db, me.id, city.town.people, now) : undefined;
    return json(week ? { code, week } : { code });
  }

  // Buildaroo's weekly contest ("Most grown this week"): the top cities, and yours.
  if (url.pathname === "/cityweek" && request.method === "GET") {
    const cur = contestWeek(now);
    const asked = Math.floor(Number(url.searchParams.get("week") ?? cur.week));
    const week = Number.isFinite(asked) && asked <= cur.week && asked >= cur.week - CONTEST_KEEP_WEEKS ? asked : cur.week;
    const player = url.searchParams.get("player") ?? "";
    const { results } = await db.prepare(
      "SELECT w.player, w.score, c.code, c.data FROM city_weeks w LEFT JOIN cities c ON c.player = w.player " +
      `WHERE w.week = ? AND w.score > 0 ORDER BY w.score DESC, w.at ASC LIMIT ${CONTEST_TOP}`).bind(week).all();
    const total = await cityWeekTotal(db, week);
    const rows = (results ?? []).map((r, i) => {
      let c = {};
      try { c = JSON.parse(r.data ?? "{}") ?? {}; } catch { /* (no city) */ }
      return { rank: i + 1, code: r.code ?? "", name: c.name ?? "", city: c.town?.name ?? "", hall: c.town?.hall ?? 1, score: Number(r.score), avatar: c.avatar ?? "", avatarColor: c.avatarColor ?? 0, frame: c.frame ?? "" };
    });
    let me = null;
    if (PLAYER.test(player)) {
      const mine = await db.prepare("SELECT score FROM city_weeks WHERE week = ? AND player = ?").bind(week, player).first();
      if (mine && mine.score > 0) me = { rank: await cityWeekRank(db, week, mine.score), score: Number(mine.score) };
    }
    return json({ week, endsIn: week === cur.week ? cur.endsIn : 0, total, rows, me });
  }

  // The weekly contest's prizes: each finished week this player grew in, paid once.
  if (url.pathname === "/cityweek/claim" && request.method === "POST") {
    const body = await request.json().catch(() => null);
    const me = await auth(body);
    if (!me) return json({ error: "not allowed" }, 403);
    const cur = contestWeek(now).week;
    const { results } = await db.prepare(
      "SELECT week, score FROM city_weeks WHERE player = ? AND week < ? AND week >= ? AND claimed = 0 AND score > 0 ORDER BY week DESC")
      .bind(me.id, cur, cur - CONTEST_KEEP_WEEKS).all();
    const rewards = [];
    for (const r of results ?? []) {
      // (Marked first, so two requests at once can't both collect the same week.)
      const done = await db.prepare("UPDATE city_weeks SET claimed = 1 WHERE week = ? AND player = ? AND claimed = 0").bind(r.week, me.id).run();
      if (!done.meta?.changes) continue;
      const rank = await cityWeekRank(db, r.week, r.score), total = await cityWeekTotal(db, r.week);
      rewards.push({ week: r.week, rank, total, score: Number(r.score), crystals: contestPrize(rank, total) });
    }
    return json({ rewards });
  }
  if (url.pathname === "/city" && request.method === "GET") {
    const code = (url.searchParams.get("code") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
    const row = code ? await db.prepare("SELECT data, at FROM cities WHERE code = ?").bind(code).first() : null;
    if (!row) return json({ error: "not found" }, 404);
    return json({ code, at: row.at, city: JSON.parse(row.data) });
  }

  // Buildaroo friend teams: several friends' names and homes built this week, in one go.
  if (url.pathname === "/cities" && request.method === "GET") {
    const codes = [...new Set((url.searchParams.get("codes") ?? "").toUpperCase().split(",").map(c => c.replace(/[^A-Z0-9]/g, "").slice(0, 8)).filter(Boolean))].slice(0, 30);
    if (!codes.length) return json({ cities: [] });
    const { results } = await db.prepare(`SELECT code, data FROM cities WHERE code IN (${codes.map(() => "?").join(",")})`).bind(...codes).all();
    return json({ cities: (results ?? []).map(r => { let c = {}; try { c = JSON.parse(r.data); } catch { /* skip */ }
      return { code: r.code, name: c.name ?? "", city: c.town?.name ?? "", week: c.town?.week ?? -1, homes: c.town?.weekHomes ?? 0 }; }) });
  }

  // Buildaroo's city board: the shared towns with the most residents (or the highest City Hall).
  if (url.pathname === "/cityboard" && request.method === "GET") {
    const by = url.searchParams.get("by") === "hall" ? "$.town.hall" : "$.town.people";
    const { results } = await db.prepare(
      `SELECT code, data FROM cities WHERE json_extract(data, '$.town') IS NOT NULL ORDER BY json_extract(data, '${by}') DESC, at ASC LIMIT 50`).all();
    const rows = (results ?? []).map((r, i) => {
      const c = JSON.parse(r.data);
      return { rank: i + 1, code: r.code, name: c.name, city: c.town?.name ?? "", people: c.town?.people ?? 0, hall: c.town?.hall ?? 1, avatar: c.avatar, avatarColor: c.avatarColor, frame: c.frame };
    });
    return json({ rows });
  }

  // Buildaroo gifts: leave one for a friend whose city you visit (once a day per friend), and
  // collect the ones left for you.
  if (url.pathname === "/gift" && request.method === "POST") {
    const body = await request.json().catch(() => null);
    const me = await auth(body);
    if (!me) return json({ error: "not allowed" }, 403);
    const to = String(body?.to ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8);
    const mine = await db.prepare("SELECT code, data FROM cities WHERE player = ?").bind(me.id).first();
    if (!mine) return json({ error: "share your city first" }, 409);
    if (!to || to === mine.code) return json({ error: "bad friend" }, 400);
    if (!(await db.prepare("SELECT 1 FROM cities WHERE code = ?").bind(to).first())) return json({ error: "not found" }, 404);
    const waiting = await db.prepare("SELECT COUNT(*) AS n FROM gifts WHERE to_code = ?").bind(to).first();
    if ((waiting?.n ?? 0) >= 50) return json({ error: "full" }, 429);
    let name = "";
    try { name = String(JSON.parse(mine.data).name ?? "").slice(0, 24); } catch { /* (no name) */ }
    const r = await db.prepare("INSERT OR IGNORE INTO gifts (to_code, from_code, from_name, day, at) VALUES (?, ?, ?, ?, ?)")
      .bind(to, mine.code, name || "A friend", Math.floor(now / 864e5), now).run();
    if (!r.meta?.changes) return json({ error: "already sent today" }, 409);
    return json({ ok: true });
  }
  if (url.pathname === "/gifts" && request.method === "POST") {
    const body = await request.json().catch(() => null);
    const me = await auth(body);
    if (!me) return json({ error: "not allowed" }, 403);
    const mine = await db.prepare("SELECT code FROM cities WHERE player = ?").bind(me.id).first();
    if (!mine) return json({ gifts: [] });
    const { results } = await db.prepare("SELECT id, from_code, from_name, at FROM gifts WHERE to_code = ? ORDER BY at LIMIT 50").bind(mine.code).all();
    const list = results ?? [];
    if (list.length) await db.prepare(`DELETE FROM gifts WHERE id IN (${list.map(() => "?").join(",")})`).bind(...list.map(g => g.id)).run();
    return json({ gifts: list.map(g => ({ from: g.from_name, code: g.from_code, at: g.at })) });
  }

  if (url.pathname === "/recovery" && request.method === "POST") {
    const body = await request.json();
    const me = await auth(body);
    if (!me) return json({ error: "not allowed" }, 403);
    if (!RECOVERY.test(body.code ?? "")) return json({ error: "bad code" }, 400);
    await db.batch([
      db.prepare("DELETE FROM recovery WHERE player = ?").bind(me.id),
      db.prepare("INSERT OR REPLACE INTO recovery (code_hash, player) VALUES (?, ?)").bind(await sha256(body.code), me.id),
    ]);
    return json({ ok: true });
  }

  if (url.pathname === "/restore" && request.method === "POST") {
    const { code } = await request.json();
    const clean = String(code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!RECOVERY.test(clean)) return json({ error: "bad code" }, 400);
    const r = await db.prepare("SELECT player FROM recovery WHERE code_hash = ?").bind(await sha256(clean)).first();
    if (!r) return json({ error: "no such code" }, 404);
    const save = await db.prepare("SELECT data FROM saves WHERE player = ?").bind(r.player).first();
    // The restoring device gets a fresh token; the old one stops posting.
    const token = randomToken();
    await db.prepare("UPDATE players SET token_hash = ? WHERE id = ?").bind(await sha256(token), r.player).run();
    return json({ player: r.player, token, data: save?.data ?? null });
  }

  if (url.pathname === "/report" && request.method === "POST") {
    const body = await request.json();
    const me = await auth(body);
    if (!me) return json({ error: "not allowed" }, 403);
    if (!PLAYER.test(body.target ?? "") || body.target === me.id) return json({ error: "bad target" }, 400);
    await db.prepare("INSERT OR IGNORE INTO reports (reporter, target, at) VALUES (?, ?, ?)").bind(me.id, body.target, now).run();
    return json({ ok: true });
  }

  // Anonymous crash and frame-rate reports. No player id, name or token is taken.
  // "feedback" is a tester's own note from Settings > Send feedback (src/feedback.ts): what
  // they wrote, how bad it was, and the game's state (version, City Hall level, graphics, the
  // last errors). It's the same anonymous table; a name is only there if the tester typed one.
  if (url.pathname === "/diag" && request.method === "POST") {
    const body = await request.json().catch(() => null);
    const items = (Array.isArray(body?.items) ? body.items.slice(0, 10) : [])
      .map(it => it?.kind === "progress" ? cleanProgress(it) : it).filter(it => it !== null);
    const v = String(body?.v ?? "").slice(0, 24), dev = String(body?.dev ?? "").slice(0, 160);
    const stmts = items.map(it => db.prepare("INSERT INTO diag (at, kind, v, dev, msg, data) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(now, DIAG_KINDS.includes(it?.kind) ? it.kind : "error", v, dev, String(it?.msg ?? "").slice(0, 300), JSON.stringify(it?.data ?? {}).slice(0, it?.kind === "feedback" ? 4000 : 1500)));
    if (stmts.length) await db.batch(stmts);
    // (Testers' own notes from "Send feedback" are kept; only machine reports are trimmed.
    // Progress milestones are sent once per install, so they have their own, larger cap and
    // a burst of errors can't push them out.)
    if (Math.random() < 0.02) {
      await db.prepare("DELETE FROM diag WHERE kind NOT IN ('feedback', 'progress') AND id <= (SELECT MAX(id) - 20000 FROM diag)").run();
      await db.prepare("DELETE FROM diag WHERE kind = 'progress' AND at <= (SELECT at FROM diag WHERE kind = 'progress' ORDER BY at DESC LIMIT 1 OFFSET ?)").bind(PROGRESS_KEEP).run();
    }
    return json({ ok: true });
  }

  // The studio's view of those reports, for the daily fix list (scripts/fix-list.mjs):
  // each distinct error per game and version, how often, on how many kinds of phone, and
  // when it was first and last seen; frame rates; testers' notes; and the progress funnel.
  // Same studio key as /stats/report; without one it's off.
  if (url.pathname === "/diag/report" && request.method === "GET") {
    const key = env.STATS_KEY, given = request.headers.get("x-stats-key") ?? "";
    if (!key || given.length !== key.length || !(await sha256(given) === await sha256(key))) return json({ error: "not found" }, 404);
    const days = Math.max(1, Math.min(30, Number(url.searchParams.get("days")) || 7));
    const since = now - days * 864e5;
    const { results } = await db.prepare(
      "SELECT kind, v, msg, json_extract(data, '$.at') AS at_where, COUNT(*) AS n, COUNT(DISTINCT dev) AS devices, MIN(at) AS first, MAX(at) AS last " +
      "FROM diag WHERE kind = 'error' AND at >= ? GROUP BY kind, v, msg, at_where ORDER BY n DESC LIMIT 200").bind(since).all();
    const perf = (await db.prepare(
      "SELECT v, COUNT(*) AS n, AVG(json_extract(data, '$.fps')) AS fps, SUM(CASE WHEN json_extract(data, '$.fps') < 45 THEN 1 ELSE 0 END) AS slow " +
      "FROM diag WHERE kind = 'perf' AND at >= ? GROUP BY v ORDER BY n DESC LIMIT 50").bind(since).all()).results ?? [];
    const feedback = (await db.prepare(
      "SELECT at, v, dev, msg, data FROM diag WHERE kind = 'feedback' AND at >= ? ORDER BY at DESC LIMIT 500").bind(since).all()).results ?? [];
    const game = v => String(v).split(" ")[0];
    // The funnel: per milestone, how many different installs reached it in the window
    // (installs that were already playing when milestones started are counted apart, as "late").
    const prog = (await db.prepare(
      "SELECT msg, CASE WHEN json_extract(data, '$.late') THEN 1 ELSE 0 END AS late, COUNT(DISTINCT json_extract(data, '$.install')) AS n " +
      "FROM diag WHERE kind = 'progress' AND at >= ? GROUP BY msg, late").bind(since).all()).results ?? [];
    const reached = (msg, late = 0) => prog.find(r => r.msg === msg && r.late === late)?.n ?? 0;
    const lateInstalls = (await db.prepare(
      "SELECT COUNT(DISTINCT json_extract(data, '$.install')) AS n FROM diag WHERE kind = 'progress' AND at >= ? AND json_extract(data, '$.late')").bind(since).first())?.n ?? 0;
    const funnel = {
      hall: Array.from({ length: PROGRESS_HALL_MAX }, (_, i) => ({ level: i + 1, installs: reached(`hall${i + 1}`), late: reached(`hall${i + 1}`, 1) })),
      returns: Object.fromEntries(PROGRESS_DAYS.map(d => [`day${d}`, reached(`day${d}`)])),
      lateInstalls,
    };
    return json({
      days,
      funnel,
      errors: (results ?? []).map(r => ({ game: game(r.v), v: r.v, kind: r.kind, msg: r.msg, where: r.at_where ?? "", n: r.n, devices: r.devices, first: new Date(r.first).toISOString(), last: new Date(r.last).toISOString() })),
      perf: perf.map(r => ({ game: game(r.v), v: r.v, n: r.n, fps: r.fps == null ? null : Math.round(r.fps), slow: r.slow })),
      feedback: feedback.map(r => {
        let data = {};
        try { data = JSON.parse(r.data); } catch { /* kept as sent */ }
        return { game: game(r.v), v: r.v, dev: r.dev, at: new Date(r.at).toISOString(), msg: r.msg, ...data };
      }),
    });
  }

  // ---------- "Beat my tower" challenges ----------
  if (url.pathname === "/challenge" && request.method === "POST") {
    const body = await request.json().catch(() => null);
    const score = Math.floor(Number(body?.score)), meters = Math.floor(Number(body?.meters)), floors = Math.floor(Number(body?.floors));
    if (![score, meters, floors].every(n => Number.isFinite(n) && n >= 0 && n < 1e8)) return json({ error: "bad tower" }, 400);
    const pace = cleanChallengePace(body?.pace);
    const id = randomId(8);
    await db.prepare("INSERT INTO challenges (id, at, name, score, meters, floors, pace) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .bind(id, now, cleanName(body?.name), score, meters, floors, JSON.stringify(pace)).run();
    return json({ id });
  }
  if (url.pathname === "/challenge" && request.method === "GET") {
    const id = (url.searchParams.get("id") ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 16);
    const row = await db.prepare("SELECT name, score, meters, floors, pace FROM challenges WHERE id = ?").bind(id).first();
    if (!row) return json({ error: "not found" }, 404);
    return json({ id, name: row.name, score: row.score, meters: row.meters, floors: row.floors, pace: JSON.parse(row.pace) });
  }
  if (url.pathname === "/challenge/try" && request.method === "POST") {
    const body = await request.json().catch(() => null);
    const id = String(body?.id ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 16), score = Math.floor(Number(body?.score));
    if (!id || !Number.isFinite(score) || score < 0 || score > 1e8) return json({ error: "bad try" }, 400);
    const ok = await db.prepare("SELECT 1 FROM challenges WHERE id = ?").bind(id).first();
    if (!ok) return json({ error: "not found" }, 404);
    // Keep a link's list of tries sane: at most 10 a minute and 500 in all.
    const n = await db.prepare("SELECT COUNT(*) AS all_n, SUM(CASE WHEN at > ? THEN 1 ELSE 0 END) AS recent FROM challenge_tries WHERE challenge = ?").bind(now - 60000, id).first();
    if ((n?.recent ?? 0) >= 10 || (n?.all_n ?? 0) >= 500) return json({ error: "too many tries" }, 429);
    await db.prepare("INSERT INTO challenge_tries (challenge, at, name, score) VALUES (?, ?, ?, ?)").bind(id, now, cleanName(body?.name), score).run();
    return json({ ok: true });
  }
  if (url.pathname === "/challenge/tries" && request.method === "GET") {
    const ids = (url.searchParams.get("ids") ?? "").split(",").map(x => x.replace(/[^A-Za-z0-9]/g, "").slice(0, 16)).filter(Boolean).slice(0, 20);
    if (!ids.length) return json({ tries: [] });
    const since = Math.floor(Number(url.searchParams.get("since") ?? "0")) || 0;
    const { results } = await db.prepare(`SELECT t.challenge AS id, t.at, t.name, t.score, c.score AS target FROM challenge_tries t JOIN challenges c ON c.id = t.challenge WHERE t.challenge IN (${ids.map(() => "?").join(",")}) AND t.at > ? ORDER BY t.at LIMIT 50`)
      .bind(...ids, since).all();
    return json({ tries: results.map(r => ({ id: r.id, at: r.at, name: r.name, score: r.score, beat: r.score > r.target })) });
  }
  // The page a challenge link opens: who's challenging you, open the game or get it.
  const page = /^\/c\/([A-Za-z0-9]{4,16})$/.exec(url.pathname);
  if (page && request.method === "GET") {
    const row = await db.prepare("SELECT name, score, meters FROM challenges WHERE id = ?").bind(page[1]).first();
    return new Response(challengePage(page[1], row), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } });
  }

  // Buildaroo invite links: the page a "visit my city" link opens.
  const vpage = /^\/v\/([A-Za-z0-9]{4,8})$/.exec(url.pathname);
  if (vpage && request.method === "GET") {
    const code = vpage[1].toUpperCase();
    const row = await db.prepare("SELECT data FROM cities WHERE code = ?").bind(code).first();
    let c = null;
    try { c = row ? JSON.parse(row.data) : null; } catch { c = null; }
    return new Response(cityPage(code, c), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "public, max-age=300" } });
  }

  // Anonymous play statistics (src/stats.ts). The install id is random and not a player id.
  if (url.pathname === "/stats" && request.method === "POST") {
    const body = await request.json().catch(() => null);
    const install = String(body?.id ?? "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 40);
    const items = Array.isArray(body?.items) ? body.items.slice(0, 20) : [];
    if (!install) return json({ error: "no id" }, 400);
    const v = String(body?.v ?? "").slice(0, 24), lang = String(body?.lang ?? "").slice(0, 5);
    const int = (x, max) => Math.max(0, Math.min(max, Math.round(Number(x) || 0)));
    // Each item may carry its own id (eid): an item sent again (after a lost reply, or
    // from a queue kept on the phone) is stored once.
    const kindOf = k => (k === "tower" || k === "event" ? k : "open");
    const stmts = items.map(it => {
      const eid = String(it?.eid ?? "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 24);
      const data = JSON.stringify(eid ? { ...(it?.data ?? {}), eid } : (it?.data ?? {})).slice(0, 500);
      const row = [now, install, kindOf(it?.kind), int(it?.day, 100000), int(it?.towers, 10000000), v, lang, data];
      return eid
        ? db.prepare("INSERT INTO stats (at, install, kind, day, towers, v, lang, data) SELECT ?, ?, ?, ?, ?, ?, ?, ? WHERE NOT EXISTS (SELECT 1 FROM stats WHERE install = ? AND json_extract(data, '$.eid') = ?)")
          .bind(...row, install, eid)
        : db.prepare("INSERT INTO stats (at, install, kind, day, towers, v, lang, data) VALUES (?, ?, ?, ?, ?, ?, ?, ?)").bind(...row);
    });
    if (stmts.length) await db.batch(stmts);
    if (Math.random() < 0.01) await db.prepare("DELETE FROM stats WHERE id <= (SELECT MAX(id) - 300000 FROM stats)").run();
    return json({ ok: true });
  }

  // The studio's numbers from the anonymous stats: do new players come back (day 1, day 7),
  // how far they get in their first steps, and what they buy and watch. Only with the
  // studio's key (set it with: npx wrangler secret put STATS_KEY); without one it's off.
  //   ?days=30         how far back to look (1-90)
  //   ?game=skyrise    only Skyrise builds (their version starts "skyrise-"); ?game=buildaroo
  //                    only the others. Both games share this server, so without it they mix.
  // Day numbers are whole UTC days since the install first played (src/stats.ts). A cohort
  // only counts installs whose day N is already over, so today's installs never pull the
  // day-1 number down before they've had their chance to come back.
  if (url.pathname === "/stats/report" && request.method === "GET") {
    const key = env.STATS_KEY, given = request.headers.get("x-stats-key") ?? "";
    if (!key || given.length !== key.length || !(await sha256(given) === await sha256(key))) return json({ error: "not found" }, 404);
    const days = Math.max(1, Math.min(90, Number(url.searchParams.get("days")) || 30));
    const game = ["skyrise", "buildaroo"].includes(url.searchParams.get("game") ?? "") ? url.searchParams.get("game") : "all";
    const since = now - days * 864e5;
    // Which builds: a condition on the version column (no user text reaches the SQL).
    const gv = game === "skyrise" ? "v LIKE 'skyrise-%'" : game === "buildaroo" ? "v NOT LIKE 'skyrise-%'" : "1 = 1";
    const today = Math.floor(now / 864e5);
    // Installs whose first open (day 0) was in the window and whose day n is over.
    const cohortSql = (n) => `SELECT DISTINCT install FROM stats WHERE kind = 'open' AND day = 0 AND ${gv} AND at >= ${Math.floor(since)} AND at < ${(today - n) * 864e5}`;
    const count = (sql) => db.prepare(`SELECT COUNT(*) AS n FROM (${sql})`).first().then(r => Number(r?.n) || 0);
    const first = (n) => count(cohortSql(n));
    const back = (n) => count(`SELECT DISTINCT install FROM stats WHERE kind = 'open' AND day = ${n} AND install IN (${cohortSql(n)})`);
    const [c1, r1, c7, r7] = await Promise.all([first(1), back(1), first(7), back(7)]);
    const rows = async (sql, ...b) => (await db.prepare(sql).bind(...b).all()).results ?? [];
    const steps = await rows(`SELECT json_extract(data, '$.name') AS step, COUNT(DISTINCT install) AS installs FROM stats WHERE kind = 'event' AND ${gv} AND at >= ? GROUP BY step ORDER BY installs DESC LIMIT 60`, since);
    const buys = await rows(`SELECT json_extract(data, '$.pack') AS pack, COUNT(*) AS n FROM stats WHERE kind = 'event' AND ${gv} AND json_extract(data, '$.name') = 'purchase_done' AND json_extract(data, '$.test') IS NOT 1 AND at >= ? GROUP BY pack ORDER BY n DESC`, since);
    const ads = await rows(`SELECT json_extract(data, '$.where') AS place, COUNT(*) AS n FROM stats WHERE kind = 'event' AND ${gv} AND json_extract(data, '$.name') = 'ad_watched' AND at >= ? GROUP BY place ORDER BY n DESC`, since);
    const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
    // Day-1 return split by what happened on day 0, to see what a returning player did
    // differently: how many towers they built that first day, and whether they turned on
    // the daily reminder. (Correlation, not proof: an A/B test is what proves a cause.)
    const c1sql = cohortSql(1);
    const towerRows = await rows(`SELECT c.install AS install, COALESCE(MAX(s.towers), 0) AS towers,
        MAX(CASE WHEN s.kind = 'event' AND json_extract(s.data, '$.name') = 'reminder_on' THEN 1 ELSE 0 END) AS reminder,
        MAX(CASE WHEN r.install IS NULL THEN 0 ELSE 1 END) AS back
      FROM (${c1sql}) c
      LEFT JOIN stats s ON s.install = c.install AND s.day = 0
      LEFT JOIN (SELECT DISTINCT install FROM stats WHERE kind = 'open' AND day = 1) r ON r.install = c.install
      GROUP BY c.install`);
    const split = (label, keep) => { const g = towerRows.filter(keep), b = g.filter(x => Number(x.back) === 1).length; return { group: label, cohort: g.length, returned: b, percent: pct(b, g.length) }; };
    const byTowers = [
      split("0 towers", x => Number(x.towers) === 0), split("1 tower", x => Number(x.towers) === 1),
      split("2-3 towers", x => Number(x.towers) >= 2 && Number(x.towers) <= 3), split("4-9 towers", x => Number(x.towers) >= 4 && Number(x.towers) <= 9),
      split("10+ towers", x => Number(x.towers) >= 10),
    ];
    const byReminder = [split("reminder on", x => Number(x.reminder) === 1), split("no reminder", x => Number(x.reminder) !== 1)];
    // The first session, in order, as a share of the day-1 cohort (where new players drop off).
    const FIRST_STEPS = ["first_tap", "first_drop", "first_perfect", "first_rescue_offered", "first_tower_completed", "second_tower_started", "tutorial_done", "third_tower_started", "reminder_offered", "reminder_on", "fifth_tower_completed"];
    const stepRows = await rows(`SELECT json_extract(data, '$.name') AS step, COUNT(DISTINCT install) AS installs FROM stats WHERE kind = 'event' AND day = 0 AND install IN (${c1sql}) GROUP BY step`);
    const firstSession = FIRST_STEPS.map(step => { const n = Number(stepRows.find(r => r.step === step)?.installs ?? 0); return { step, installs: n, percent: pct(n, c1) }; });
    // Seconds from launch to the first tap on Play, and day-0 play time (medians).
    const median = (xs) => { const a = xs.filter(Number.isFinite).sort((x, y) => x - y); return a.length ? a[Math.floor(a.length / 2)] : null; };
    const tapRows = await rows(`SELECT json_extract(data, '$.secs') AS secs FROM stats WHERE kind = 'event' AND json_extract(data, '$.name') = 'first_tap' AND install IN (${c1sql})`);
    const playRows = await rows(`SELECT install, SUM(json_extract(data, '$.secs')) AS secs FROM stats WHERE kind = 'event' AND day = 0 AND json_extract(data, '$.name') = 'session' AND install IN (${c1sql}) GROUP BY install`);
    // Skyrise's worldwide-launch gate: day-1 return at 35% or more (with enough installs to trust it).
    const GATE = 35, MIN_COHORT = 200, d1 = pct(r1, c1);
    return json({
      days, game,
      newInstalls: c1,
      day1: { cohort: c1, returned: r1, percent: d1 },
      day7: { cohort: c7, returned: r7, percent: pct(r7, c7) },
      gate: { target: GATE, minCohort: MIN_COHORT, verdict: c1 < MIN_COHORT ? "too few installs yet" : d1 >= GATE ? "go" : "not yet" },
      day1By: { towersOnDay0: byTowers, reminder: byReminder },
      firstSession,
      medians: { secsToFirstTap: median(tapRows.map(r => Number(r.secs))), day0PlaySecs: median(playRows.map(r => Number(r.secs))) },
      steps, purchases: buys, ads,
    });
  }

  if (url.pathname === "/runs" && request.method === "POST") {
    const body = await request.json();
    const { player, token, record } = body ?? {};
    if (!PLAYER.test(player ?? "") || typeof token !== "string") return json({ error: "bad player" }, 400);
    const row = await db.prepare("SELECT token_hash, last_run FROM players WHERE id = ?").bind(player).first();
    if (!row || !timingSafeEqual(row.token_hash, await sha256(token))) return json({ error: "not allowed" }, 403);
    if (now - row.last_run < RUN_GAP_MS) return json({ error: "too fast" }, 429);
    if (!record || (record.mode !== "classic" && record.mode !== "daily")) return json({ error: "this mode isn't ranked" }, 400);

    // Only current towers: this week (or last, for towers finished just after midnight
    // Monday), and today's or yesterday's Daily with its real seed.
    const week = weekIndex(now), day = dayNumber(now);
    // Last week is only accepted in the first two hours of a new week (a tower that was
    // still going at midnight), so nobody can pick an easier week's rules.
    const lastWeekOk = record.week === week - 1 && weekIndex(now - 2 * 3600e3) === week - 1;
    if (record.week !== week && !lastWeekOk) return json({ error: "old tower" }, 400);
    // A new player's slower first tower is practice, not ranked.
    if (record.easy) return json({ error: "practice tower" }, 400);
    if (record.mode === "daily" && record.boosts && (record.boosts.rewind || record.boosts.gold)) {
      return json({ error: "boosts aren't used on the Daily" }, 400);
    }
    if (record.mode === "daily" && ((record.day !== day && record.day !== day - 1) || record.seed !== dailySeed(record.day))) {
      return json({ error: "not today's Daily" }, 400);
    }
    if (JSON.stringify(record).length > 60000) return json({ error: "too long" }, 413);
    // Ranked towers use the current rules, or the previous ones (phones that haven't
    // updated yet), not any older set a player might find easier.
    if (!Number.isInteger(record.rules) || record.rules < RULES - 1) return json({ error: "old rules" }, 400);

    // Count the attempt before the (costly) replay, so bad records can't be sent nonstop.
    await db.prepare("UPDATE players SET last_run = ? WHERE id = ?").bind(now, player).run();
    const out = replayRun(record);
    if (!out.ok) return json({ error: `rejected: ${out.reason}` }, 422);
    const { score, meters } = out.summary;

    // Boosts make a tower easier, so each one claimed must be one the player had.
    const claimed = RUN_BOOSTS.filter(b => record.boosts?.[b]), runKey = boostRunKey(record);
    for (const b of claimed) {
      if (!(await boostAvailable(db, player, b, runKey))) return json({ error: "boost not owned" }, 400);
    }

    const name = cleanName(body.name), level = Math.max(1, Math.min(999, Math.floor(Number(body.level) || 1)));
    const up = "INSERT INTO scores (board, period, player, score, meters, at) VALUES (?, ?, ?, ?, ?, ?) " +
      "ON CONFLICT (board, period, player) DO UPDATE SET score = excluded.score, meters = excluded.meters, at = excluded.at " +
      "WHERE excluded.score > scores.score";
    const boards = [["week", record.week], ["all", 0]];
    if (record.mode === "daily") boards.unshift(["daily", record.day]);
    // The Community Spire: this checked tower's perfect drops join the week's shared tower.
    const spire = spireAdd(out.summary.perfects);
    await db.batch([
      db.prepare("UPDATE players SET name = ?, level = ?, last_run = ? WHERE id = ?").bind(name, level, now, player),
      ...(spire > 0 ? [db.prepare("INSERT INTO spire (week, player, floors) VALUES (?, ?, ?) ON CONFLICT (week, player) DO UPDATE SET floors = floors + excluded.floors").bind(week, player, spire)] : []),
      ...claimed.map(b => db.prepare("INSERT OR IGNORE INTO boost_uses (player, boost, run, at) VALUES (?, ?, ?, ?)").bind(player, b, runKey, now)),
      ...boards.map(([b, period]) => db.prepare(up).bind(b, period, player, score, meters, now)),
    ]);
    // Keep this tower's pace as the player's ghost on each board where it's now their best.
    const pace = JSON.stringify(out.pace.slice(0, MAX_GHOST));
    const ghostUp = "INSERT INTO ghosts (board, period, player, pace) SELECT ?, ?, ?, ? WHERE " +
      "(SELECT score FROM scores WHERE board = ? AND period = ? AND player = ?) = ? " +
      "ON CONFLICT (board, period, player) DO UPDATE SET pace = excluded.pace";
    await db.batch(boards.filter(([b]) => b !== "all").map(([b, period]) => db.prepare(ghostUp).bind(b, period, player, pace, b, period, player, score)));
    const ranks = {};
    for (const [b, period] of boards) ranks[b] = await rankOf(db, b, period, player);
    return json({ score, meters, ranks });
  }

  // The Community Spire: this week's shared tower, how many built it, and your share.
  if (url.pathname === "/spire" && request.method === "GET") {
    const week = weekIndex(now), player = url.searchParams.get("player") ?? "";
    const all = await db.prepare("SELECT COALESCE(SUM(floors), 0) AS floors, COUNT(*) AS builders FROM spire WHERE week = ?").bind(week).first();
    const mine = PLAYER.test(player) ? await db.prepare("SELECT floors FROM spire WHERE week = ? AND player = ?").bind(week, player).first() : null;
    return json({ week, floors: Number(all?.floors ?? 0), builders: Number(all?.builders ?? 0), mine: Number(mine?.floors ?? 0) });
  }

  // A rival to race: the player just above you on the board (or the lowest-ranked score
  // you haven't got yet), with how fast their best tower grew.
  if (url.pathname === "/ghost" && request.method === "GET") {
    const board = url.searchParams.get("board") ?? "";
    const period = Math.floor(Number(url.searchParams.get("period") ?? "0"));
    const player = url.searchParams.get("player") ?? "";
    if (!["week", "daily"].includes(board) || !Number.isFinite(period) || !PLAYER.test(player)) return json({ error: "bad board" }, 400);
    const mine = await db.prepare("SELECT score FROM scores WHERE board = ? AND period = ? AND player = ?").bind(board, period, player).first();
    const row = await db.prepare(
      `SELECT g.player, g.pace, s.score, s.meters, CASE WHEN (SELECT COUNT(*) FROM reports r WHERE r.target = s.player) >= ${HIDE_AFTER} THEN '' ELSE p.name END AS name ` +
      "FROM ghosts g JOIN scores s ON s.board = g.board AND s.period = g.period AND s.player = g.player JOIN players p ON p.id = g.player " +
      "WHERE g.board = ? AND g.period = ? AND g.player != ? AND s.score > ? ORDER BY s.score ASC LIMIT 1")
      .bind(board, period, player, mine?.score ?? 0).first();
    if (!row) return json({ ghost: null });
    let pace = [];
    try { pace = JSON.parse(row.pace); } catch { /* keep empty */ }
    return json({ ghost: { id: row.player, name: row.name || defaultName(row.player), score: row.score, meters: row.meters, pace: Array.isArray(pace) ? pace.slice(0, MAX_GHOST) : [] } });
  }

  if (url.pathname === "/board" && request.method === "GET") {
    const board = url.searchParams.get("board") ?? "";
    const period = Math.floor(Number(url.searchParams.get("period") ?? "0"));
    const player = url.searchParams.get("player") ?? "";
    if (!BOARDS.includes(board) || !Number.isFinite(period)) return json({ error: "bad board" }, 400);
    const { results } = await db.prepare(
      `SELECT s.player, s.score, s.meters, CASE WHEN (SELECT COUNT(*) FROM reports r WHERE r.target = s.player) >= ${HIDE_AFTER} THEN '' ELSE p.name END AS name, p.level FROM scores s JOIN players p ON p.id = s.player ` +
      "WHERE s.board = ? AND s.period = ? ORDER BY s.score DESC, s.at ASC LIMIT 100").bind(board, period).all();
    const total = (await db.prepare("SELECT COUNT(*) AS n FROM scores WHERE board = ? AND period = ?").bind(board, period).first())?.n ?? 0;
    const top = results.map((r, i) => ({ rank: i + 1, id: r.player, name: r.name || defaultName(r.player), level: r.level, score: r.score, meters: r.meters }));
    let me = null;
    if (PLAYER.test(player)) {
      const mine = await db.prepare("SELECT score, meters FROM scores WHERE board = ? AND period = ? AND player = ?").bind(board, period, player).first();
      if (mine) me = { rank: await rankOf(db, board, period, player), score: mine.score, meters: mine.meters };
    }
    return json({ board, period, total, top, me });
  }

  return json({ error: "not found" }, 404);
}

// ---------- Boosts ----------
//
// A ranked tower's record says which boosts it used (an extra rewind, gold rush) and the
// replay trusts that, so the server keeps its own books per player and boost:
//   boost_uses: each boosted tower it has ranked (a tower is known by its week and seed);
//   boost_bank: credit, the most boosts the player can be shown to have bought. Each cloud
//     save shows the boosts held; on top of those come the ones already used on ranked
//     towers, and the ones taken by boosted towers still queued on the phone that aren't
//     ranked yet (the game lists those as "queuedBoosts" in the save it sends). For an
//     honest player that sum never exceeds what they bought. The credit only goes up.
// A boosted tower is ranked only while (towers ranked with that boost) < credit, so a boost
// must show up in the player's cloud save before it counts, each one counts once, and
// sending an old save again adds nothing (its queued towers are ranked by then). The game
// sends its save just before posting a boosted tower (src/online.ts flush), with that tower
// in its queue, so honest players are always covered. A tower claiming a boost the player
// didn't have gets 400 "boost not owned" and isn't ranked.
// The save (stars included) still comes from the phone, so this can't stop a forged save;
// it stops a tower that just claims boosts, and the same boost being claimed again.

/** The boosts a ranked record can claim (Double XP doesn't change the score). */
const RUN_BOOSTS = ["rewind", "gold"];

const boostRunKey = rec => `${Math.floor(Number(rec.week))}:${Math.floor(Number(rec.seed))}`;

async function boostsUsed(db, player, boost) {
  return (await db.prepare("SELECT COUNT(*) AS n FROM boost_uses WHERE player = ? AND boost = ?").bind(player, boost).first())?.n ?? 0;
}

/** Whether a tower (by its key) may be ranked with this boost. */
async function boostAvailable(db, player, boost, runKey) {
  const again = await db.prepare("SELECT 1 AS x FROM boost_uses WHERE player = ? AND boost = ? AND run = ?").bind(player, boost, runKey).first();
  if (again) return false;
  const bank = await db.prepare("SELECT credit FROM boost_bank WHERE player = ? AND boost = ?").bind(player, boost).first();
  return (await boostsUsed(db, player, boost)) < (bank?.credit ?? 0);
}

/** Raises the player's boost credit from a cloud save they just sent. */
async function creditBoosts(db, player, data) {
  let save;
  try { save = JSON.parse(data); } catch { return; }
  for (const b of RUN_BOOSTS) {
    // A phone holds at most MAX_BOOSTS of each and queues at most 5 towers.
    const held = Math.max(0, Math.min(MAX_BOOSTS, Math.floor(Number(save?.boosts?.[b])) || 0));
    const list = save?.queuedBoosts?.[b];
    const queued = [...new Set((Array.isArray(list) ? list : []).filter(k => typeof k === "string" && /^-?\d{1,10}:-?\d{1,10}$/.test(k)))].slice(0, 5);
    let waiting = 0;
    for (const k of queued) {
      if (!(await db.prepare("SELECT 1 AS x FROM boost_uses WHERE player = ? AND boost = ? AND run = ?").bind(player, b, k).first())) waiting++;
    }
    if (!held && !waiting) continue;
    const credit = held + waiting + (await boostsUsed(db, player, b));
    await db.prepare("INSERT INTO boost_bank (player, boost, credit) VALUES (?, ?, ?) " +
      "ON CONFLICT (player, boost) DO UPDATE SET credit = MAX(boost_bank.credit, excluded.credit)").bind(player, b, credit).run();
  }
}

// ---------- Buildaroo's weekly contest ----------
//
// city_weeks keeps, per week and player, the score (people gained this week), the people
// the town had at its last share, and when. Each share adds what the town gained since the
// previous one, clamped by contestDelta (src/logic/contest.ts) to what a city can really
// grow in the time between: a made-up jump only counts as far as real play could go. A
// player's first share of a week counts from their last share of an earlier week (so growth
// over the weekend isn't lost); a brand-new player starts at 0.

/** Adds a share to this week's contest and returns the week's number and score. */
async function cityWeekAdd(db, player, people, now) {
  const { week, start } = contestWeek(now);
  const row = await db.prepare("SELECT score, last, at FROM city_weeks WHERE week = ? AND player = ?").bind(week, player).first();
  if (row) {
    const add = contestDelta(row.last, people, now - row.at);
    await db.prepare("UPDATE city_weeks SET score = score + ?, last = ?, at = ? WHERE week = ? AND player = ?").bind(add, people, now, week, player).run();
    return { week, score: Number(row.score) + add };
  }
  const prev = await db.prepare("SELECT last, at FROM city_weeks WHERE player = ? AND week < ? ORDER BY week DESC LIMIT 1").bind(player, week).first();
  const add = prev ? contestDelta(prev.last, people, now - Math.max(prev.at, start)) : 0;
  await db.prepare("INSERT INTO city_weeks (week, player, score, last, at, claimed) VALUES (?, ?, ?, ?, ?, 0) ON CONFLICT (week, player) DO NOTHING")
    .bind(week, player, add, people, now).run();
  return { week, score: add };
}

async function cityWeekRank(db, week, score) {
  const r = await db.prepare("SELECT COUNT(*) AS n FROM city_weeks WHERE week = ? AND score > ?").bind(week, score).first();
  return 1 + Number(r?.n ?? 0);
}

async function cityWeekTotal(db, week) {
  return Number((await db.prepare("SELECT COUNT(*) AS n FROM city_weeks WHERE week = ? AND score > 0").bind(week).first())?.n ?? 0);
}

async function rankOf(db, board, period, player) {
  const r = await db.prepare(
    "SELECT 1 + (SELECT COUNT(*) FROM scores o WHERE o.board = s.board AND o.period = s.period AND o.score > s.score) AS rank " +
    "FROM scores s WHERE s.board = ? AND s.period = ? AND s.player = ?").bind(board, period, player).first();
  return r?.rank ?? null;
}

/** Letters, digits, spaces and a little punctuation, up to 16 characters. */
/** Six letters and digits without look-alikes. */
function friendCode() {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return [...bytes].map(b => abc[b % abc.length]).join("");
}

/** Only the few things a friend's visit shows, checked and capped. */
function cleanCity(c) {
  if (!c || typeof c !== "object") return null;
  const n = (v, max) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(max, Math.floor(Number(v)))) : 0);
  const id = (v) => String(v ?? "").replace(/[^a-z0-9_]/g, "").slice(0, 24);
  const skyline = (Array.isArray(c.skyline) ? c.skyline : []).slice(0, 9).map(t => ({ f: n(t?.f, 2000), s: id(t?.s), h: id(t?.h), d: id(t?.d) }));
  const city = (Array.isArray(c.city) ? c.city : []).slice(0, 20).map(id).filter(Boolean);
  const place = {};
  for (const [k, v] of Object.entries(c.place && typeof c.place === "object" ? c.place : {}).slice(0, 20)) place[id(k)] = id(v);
  return {
    name: cleanName(c.name), population: n(c.population, 1e10), best: n(c.best, 1e9), meters: n(c.meters, 1e6),
    level: n(c.level, 999), theme: id(c.theme), islandLevel: n(c.islandLevel, 99), avatar: id(c.avatar),
    avatarColor: n(c.avatarColor, 7), frame: id(c.frame), skyline, city, place, town: cleanTown(c.town),
  };
}

/** Buildaroo: the town a friend sees when they visit, and what the city board ranks. */
function cleanTown(t) {
  if (!t || typeof t !== "object") return undefined;
  const n = (v, max) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(max, Math.floor(Number(v)))) : 0);
  const id = (v) => String(v ?? "").replace(/[^a-z0-9_]/g, "").slice(0, 24);
  const lot = (v) => (/^g:-?\d{1,3},-?\d{1,3}$/.test(String(v)) ? String(v) : "");
  const levels = {}, props = {}, placed = {}, paint = {};
  for (const [k, v] of Object.entries(t.levels && typeof t.levels === "object" ? t.levels : {}).slice(0, 40)) if (id(k)) levels[id(k)] = n(v, 100000);
  for (const [k, v] of Object.entries(t.props && typeof t.props === "object" ? t.props : {}).slice(0, 300)) if (lot(k)) props[lot(k)] = n(v, 5);
  for (const [k, v] of Object.entries(t.placed && typeof t.placed === "object" ? t.placed : {}).slice(0, 20)) if (lot(k) && id(v)) placed[lot(k)] = id(v);
  for (const [k, v] of Object.entries(t.paint && typeof t.paint === "object" ? t.paint : {}).slice(0, 40)) if (id(k) && id(v)) paint[id(k)] = id(v);
  return {
    name: cleanName(t.name), hall: n(t.hall, 99), people: n(t.people, 1e9),
    levels, props, placed, paint,
    week: n(t.week, 1e6), weekHomes: n(t.weekHomes, 1e5),
    decor: (Array.isArray(t.decor) ? t.decor : []).slice(0, 30).map(id).filter(Boolean),
    land: (Array.isArray(t.land) ? t.land : []).slice(0, 10).map(id).filter(Boolean),
  };
}

function cleanName(v) {
  const name = String(v ?? "").replace(/[^\p{L}\p{N} _.-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 16);
  return BLOCKED.some(w => name.toLowerCase().replace(/[^a-z]/g, "").includes(w)) ? "" : name;
}

const defaultName = id => `Builder ${id.replace(/[^a-z0-9]/gi, "").slice(-4).toUpperCase()}`;

// A short list of words that never belong in a public name. Players can be renamed by hand
// in the D1 console if something else slips through.
const BLOCKED = ["fuck", "shit", "cunt", "nigg", "fagg", "rape", "nazi", "hitler", "whore", "slut"];

function randomToken() {
  const b = new Uint8Array(24);
  crypto.getRandomValues(b);
  return [...b].map(x => x.toString(16).padStart(2, "0")).join("");
}

async function sha256(text) {
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, "0")).join("");
}


// ---------- Challenge helpers ----------

function randomId(n) {
  const abc = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789", bytes = crypto.getRandomValues(new Uint8Array(n));
  return [...bytes].map(b => abc[b % abc.length]).join("");
}

/** A ghost pace from a phone: whole ticks that never go down, at most 1000 floors. */
function cleanChallengePace(v) {
  const out = [];
  if (!Array.isArray(v)) return out;
  for (const x of v.slice(0, 1000)) {
    if (typeof x !== "number" || !Number.isFinite(x) || x < 0 || x > 1e7 || (out.length && x < out[out.length - 1])) break;
    out.push(Math.floor(x));
  }
  return out;
}

const escHtml = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Store pages. The App Store link becomes the app's own page once it's live (set APP_STORE_URL).
const PLAY_URL = "https://play.google.com/store/apps/details?id=com.bigbrucestudios.buildaroo";
const APP_STORE_URL = "https://apps.apple.com/search?term=Skyrise%20Tower%20Stack";

const BUILDAROO_APP_STORE = "https://apps.apple.com/search?term=Buildaroo";

/** A Buildaroo invite: whose city it is, open the game there or get it. */
function cityPage(code, c) {
  const who = c?.name ? escHtml(c.name) : "A friend";
  const town = c?.town?.name ? escHtml(c.town.name) : "";
  const title = c ? `${who} invites you to visit ${town || "their city"}!` : "Buildaroo: build your own city";
  const line = c?.town ? `A City Hall at level ${Number(c.town.hall) || 1} and ${Number(c.town.people || 0).toLocaleString("en-US")} people. Come and look around, leave a gift, and build your own city.` : "Start with one coffee cart and grow a whole city.";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta property="og:title" content="${title}"><meta property="og:description" content="${line}">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:600 17px/1.4 system-ui,-apple-system,sans-serif;color:#1b1f4a;background:linear-gradient(180deg,#8fc6ff,#c9f0d8)}
main{width:min(420px,calc(100% - 32px));padding:28px 22px;border-radius:28px;background:rgba(255,255,255,.9);box-shadow:0 20px 50px rgba(20,24,70,.2);text-align:center}
h1{margin:0 0 10px;font-size:26px;letter-spacing:-.02em}p{margin:0 0 20px;color:#4a4f7a}
a{display:block;margin:10px 0;padding:15px;border-radius:18px;text-decoration:none;font-weight:800}
.open{background:#f63476;color:#fff;box-shadow:0 8px 20px rgba(246,52,118,.3)}.store{background:rgba(27,31,74,.07);color:#1b1f4a}</style></head>
<body><main><h1>🏙️ ${title}</h1><p>${line}</p>
<a class="open" href="skyrise://v/${escHtml(code)}">Open in Buildaroo</a>
<a class="store" href="${BUILDAROO_APP_STORE}">Get it on the App Store</a>
<a class="store" href="${PLAY_URL}">Get it on Google Play</a></main></body></html>`;
}

function challengePage(id, row) {
  const who = row ? (row.name ? escHtml(row.name) : "A friend") : "";
  const title = row ? `${who} challenges you on Skyrise!` : "Skyrise: Tower Stack";
  const line = row ? `Their tower is ${Number(row.meters).toLocaleString("en-US")} m tall with ${Number(row.score).toLocaleString("en-US")} people living in it. Can you build a bigger one?` : "Stack floors, grow your sky city and race your friends.";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${title}</title><meta property="og:title" content="${title}"><meta property="og:description" content="${line}">
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font:600 17px/1.4 system-ui,-apple-system,sans-serif;color:#1b1f4a;background:linear-gradient(180deg,#8fc6ff,#ffe1c6)}
main{width:min(420px,calc(100% - 32px));padding:28px 22px;border-radius:28px;background:rgba(255,255,255,.88);box-shadow:0 20px 50px rgba(20,24,70,.2);text-align:center}
h1{margin:0 0 10px;font-size:26px;letter-spacing:-.02em}p{margin:0 0 20px;color:#4a4f7a}
a{display:block;margin:10px 0;padding:15px;border-radius:18px;text-decoration:none;font-weight:800}
.open{background:#f63476;color:#fff;box-shadow:0 8px 20px rgba(246,52,118,.3)}.store{background:rgba(27,31,74,.07);color:#1b1f4a}</style></head>
<body><main><h1>🏙️ ${title}</h1><p>${line}</p>
<a class="open" href="skyrise://c/${escHtml(id)}">Open in Skyrise</a>
<a class="store" href="${APP_STORE_URL}">Get it on the App Store</a>
<a class="store" href="${PLAY_URL}">Get it on Google Play</a></main></body></html>`;
}
