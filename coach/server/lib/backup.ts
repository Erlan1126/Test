// Nightly backups. Neon's free plan can only rewind 6 hours, so a mistake noticed the next morning would be
// permanent. Every night the whole database is written out, compressed and encrypted (AES-256-GCM with
// BACKUP_KEY, which lives only in Vercel), and saved to a private Vercel Blob store. 35 nights are kept.
import { gzipSync, gunzipSync } from "node:zlib";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Restore order matters: users first, then what points at them. Sessions and rate limits are not kept
// (everyone simply logs in again after a restore).
export const TABLES = ["users", "meals", "logs", "feedback", "ai_calls", "events", "coach_prefs", "insights", "user_settings"] as const;
// Postgres text[] columns: passed as JS arrays (the driver converts them), never as JSON text.
const PG_ARRAYS = new Set(["likes", "avoid"]);
const ORDER: Partial<Record<(typeof TABLES)[number], string>> = { coach_prefs: "updated_at", user_settings: "updated_at" };
type Query = (text: string, params?: unknown[]) => Promise<Record<string, unknown>[]>;

export type Backup = { version: 1; made_at: string; counts: Record<string, number>; tables: Record<string, Record<string, unknown>[]> };

function key(): Buffer {
  const k = Buffer.from(process.env.BACKUP_KEY || "", "base64");
  if (k.length !== 32) throw new Error("BACKUP_KEY must be 32 random bytes, base64");
  return k;
}

export async function dump(q: Query): Promise<Backup> {
  const tables: Backup["tables"] = {}, counts: Record<string, number> = {};
  for (const t of TABLES) {
    tables[t] = await q(`select * from ${t} order by ${ORDER[t] ?? "created_at"}`);
    counts[t] = tables[t].length;
  }
  return { version: 1, made_at: new Date().toISOString(), counts, tables };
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
    for (const r of rows) {
      const cols = Object.keys(r);
      const vals = cols.map((c) => (PG_ARRAYS.has(c) || r[c] === null || typeof r[c] !== "object" || r[c] instanceof Date ? r[c] : JSON.stringify(r[c])));
      await q(`insert into ${t} (${cols.map((c) => `"${c}"`).join(",")}) values (${cols.map((_, i) => `$${i + 1}`).join(",")})`, vals);
    }
    restored[t] = rows.length;
  }
  // bigserial ids carry on after the restored rows.
  for (const t of ["ai_calls", "events", "insights"]) await q(`select setval(pg_get_serial_sequence('${t}', 'id'), coalesce((select max(id) from ${t}), 1))`);
  return restored;
}
