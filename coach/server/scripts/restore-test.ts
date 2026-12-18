// Restore test: loads a backup file into an EMPTY local Postgres and checks every table came back.
//   BACKUP_KEY=... RESTORE_DATABASE_URL=postgres://...@127.0.0.1:5432/restore_test node scripts/restore-test.ts backup.bin
// Refuses any database that isn't on this machine, so it can never write over production.
import { readFileSync } from "node:fs";
import pg from "pg";
import { open, restore, TABLES } from "../lib/backup.ts";

const url = process.env.RESTORE_DATABASE_URL || "";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(url)) { console.error("RESTORE_DATABASE_URL must be a local Postgres."); process.exit(1); }
const file = process.argv[2];
if (!file) { console.error("Give the backup file path."); process.exit(1); }

const b = open(readFileSync(file));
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
