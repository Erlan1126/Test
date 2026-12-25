// Nightly backups. Neon's free plan can only rewind 6 hours, so a mistake noticed the next morning would be
// permanent. Every night the whole database is written out, compressed and encrypted (AES-256-GCM with
// BACKUP_KEY, which lives only in Vercel), and saved to a private Vercel Blob store. 35 nights are kept.
import { gzipSync, gunzipSync } from "node:zlib";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Restore order matters: users first, then what points at them. Sessions and rate limits are not kept
// (everyone simply logs in again after a restore).
export const TABLES = ["users", "meals", "logs", "feedback", "ai_calls", "events", "coach_prefs", "insights", "user_settings", "waitlist"] as const;
type Table = (typeof TABLES)[number];
const idOf = (t: Table) => (t === "coach_prefs" || t === "user_settings" ? "user_id" : "id");
// Neon refuses an answer over 64 MB, so every table is read in pages. Feedback can hold a picture, so few at a time.
const PAGE = (t: Table) => (t === "feedback" ? 20 : 5000);
type Query = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

export type Backup = { version: 1; made_at: string; counts: Record<string, number>; tables: Record<string, Record<string, unknown>[]> };

function key(): Buffer {
  const k = Buffer.from(process.env.BACKUP_KEY || "", "base64");
  if (k.length !== 32) throw new Error("BACKUP_KEY must be 32 random bytes, base64");
  return k;
}

export async function dump(q: Query): Promise<Backup> {
  const tables: Backup["tables"] = {};
  // People keep using the app while this runs. Users are read last, so someone who signs up meanwhile is never missing
  // for a row that was already read; rows of someone who deleted their account meanwhile are dropped below.
  for (const t of [...TABLES].reverse()) {
    const id = idOf(t), n = PAGE(t), rows: Record<string, unknown>[] = [];
    for (;;) {
      const page = await q(`select * from ${t} ${rows.length ? `where ${id} > $1` : ""} order by ${id} limit ${n}`, rows.length ? [rows[rows.length - 1][id]] : []);
      for (const r of page) rows.push(r);
      if (page.length < n) break;
    }
    tables[t] = rows;
  }
  return without({ version: 1, made_at: new Date().toISOString(), counts: {}, tables });
}

/**
 * The same backup without the people (or waitlist emails) in `gone`, and without rows that belong to nobody in it.
 * A restore needs `gone`: whoever deleted their account after the backup was made must not come back.
 */
export function without(b: Backup, gone: Iterable<string> = []): Backup {
  const out = new Set([...gone].map((x) => x.trim().toLowerCase()).filter(Boolean));
  const users = b.tables.users.filter((u) => !out.has(String(u.id)));
  const ids = new Set(users.map((u) => u.id));
  const tables: Backup["tables"] = {}, counts: Record<string, number> = {};
  for (const t of TABLES) {
    const rows = b.tables[t] ?? [];
    tables[t] = t === "users" ? users
      : t === "waitlist" ? rows.filter((r) => !out.has(String(r.email)))
      // AI costs stay in our totals without the person, the same as when an account is deleted.
      : t === "ai_calls" ? rows.map((r) => (r.user_id && !ids.has(r.user_id) ? { ...r, user_id: null } : r))
      : rows.filter((r) => !r.user_id || ids.has(r.user_id));
    counts[t] = tables[t].length;
  }
  return { ...b, counts, tables };
}

/** Backup -> gzip -> AES-256-GCM. File layout: 12-byte IV | 16-byte tag | ciphertext. */
export function seal(b: Backup, k = key()): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", k, iv);
  const body = Buffer.concat([c.update(gzipSync(JSON.stringify(b))), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]);
}
export function open(file: Buffer, k = key()): Backup {
  const d = createDecipheriv("aes-256-gcm", k, file.subarray(0, 12));
  d.setAuthTag(file.subarray(12, 28));
  return JSON.parse(gunzipSync(Buffer.concat([d.update(file.subarray(28)), d.final()])).toString("utf8"));
}

/** Loads a backup into an EMPTY database that already has the schema (db/schema.sql). Used by the restore test. */
export async function restore(b: Backup, q: Query): Promise<Record<string, number>> {
  const restored: Record<string, number> = {};
  for (const t of TABLES) {
    const rows = b.tables[t] ?? [];
    const cols = Object.keys(rows[0] ?? {}).map((c) => `"${c}"`).join(",");
    // Many rows per request: one by one, a few hundred thousand rows over the network would take an hour.
    for (let i = 0; i < rows.length; ) {
      const part: string[] = [];
      for (let size = 0; i < rows.length && part.length < 1000 && size < 4e6; i++) { part.push(JSON.stringify(rows[i])); size += part[part.length - 1].length; }
      await q(`insert into ${t} (${cols}) select ${cols} from jsonb_populate_recordset(null::${t}, $1::jsonb)`, [`[${part.join(",")}]`]);
    }
    restored[t] = rows.length;
  }
  // bigserial ids carry on after the restored rows.
  for (const t of ["ai_calls", "events", "insights", "waitlist"]) await q(`select setval(pg_get_serial_sequence('${t}', 'id'), coalesce((select max(id) from ${t}), 1))`);
  return restored;
}
