import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) { console.error("Set DATABASE_URL first."); process.exit(1); }
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
let run, done = async () => {};
if (local) {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  run = (s) => client.query(s);
  done = () => client.end();
} else {
  const sql = neon(url);
  run = (s) => sql.query(s);
}
const text = readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8");
const statements = text
  .split("\n").filter((l) => !l.trim().startsWith("--")).join("\n")
  .split(";").map((s) => s.trim()).filter(Boolean);
for (const s of statements) await run(s);
await done();
console.log(`Applied ${statements.length} statements.`);
