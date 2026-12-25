// Restore test: loads a backup file into an EMPTY local Postgres and checks every table came back.
//   BACKUP_KEY=... RESTORE_DATABASE_URL=postgres://...@127.0.0.1:5432/restore_test node scripts/restore-test.ts backup.bin
// Refuses any database that isn't on this machine, and any that isn't empty, so it can never write over production.
// A real restore (PLATFORM.md, "Restoring for real") goes into a NEW, empty database: name its host in RESTORE_HOST_OK.
// GONE_FILE=gone.txt: ids of accounts deleted since the backup, and waitlist emails removed since, one per line.
import { readFileSync } from "node:fs";
import pg from "pg";
import { open, restore, without, TABLES } from "../lib/backup.ts";

const url = process.env.RESTORE_DATABASE_URL || "";
const host = URL.canParse(url) ? new URL(url).hostname : "";
const local = host === "localhost" || host === "127.0.0.1";
if (!local && (!host || process.env.RESTORE_HOST_OK !== host)) { console.error("RESTORE_DATABASE_URL must be a local Postgres."); process.exit(1); }
const file = process.argv[2];
if (!file) { console.error("Give the backup file path."); process.exit(1); }

const full = open(readFileSync(file));
const gone = process.env.GONE_FILE ? readFileSync(process.env.GONE_FILE, "utf8").split("\n") : [];
const b = without(full, gone);
console.log(`Left out because they were deleted since: ${full.tables.users.length - b.tables.users.length} accounts.`);
if (!local && !process.env.GONE_FILE) { console.error("A real restore needs GONE_FILE (it may be empty), or deleted accounts come back."); process.exit(1); }
const client = new pg.Client({ connectionString: url });
await client.connect();
const q = async (t: string, p: unknown[] = []) => (await client.query(t, p)).rows;
const schema = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8")
  .split("\n").filter((l) => !l.trim().startsWith("--")).join("\n").split(";").map((s) => s.trim()).filter(Boolean);
for (const s of schema) await q(s);
for (const t of TABLES) if ((await q(`select count(*)::int as n from ${t}`))[0].n) { console.error(`${t} is not empty: use an empty database.`); process.exit(1); }
await restore(b, q);
let ok = true;
for (const t of TABLES) {
  const n = (await q(`select count(*)::int as n from ${t}`))[0].n;
  const want = b.counts[t] ?? 0;
  console.log(`${n === want ? "ok  " : "FAIL"} ${t}: ${n} of ${want}`);
  if (n !== want) ok = false;
}
await client.end();
console.log(ok ? `Restore test passed (backup from ${b.made_at}).` : "Restore test FAILED.");
process.exit(ok ? 0 : 1);
