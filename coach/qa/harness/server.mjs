// Starts the real Goodserving server (coach/server) on a throwaway local Postgres, wired to the stand-ins.
// Refuses to run against anything but a local database: the gate never touches production data.
import { spawn, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import pg from "pg";
import { PORTS } from "./stubs.mjs";

const SERVER = fileURLToPath(new URL("../../server/", import.meta.url));
export const DATABASE_URL = process.env.QA_DATABASE_URL || "postgres://postgres:postgres@127.0.0.1:5432/sately_qa";
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(DATABASE_URL)) {
  console.error("QA refuses to run: QA_DATABASE_URL must be a local Postgres, never a real database.");
  process.exit(2);
}

export const serverEnv = {
  ...process.env,
  NODE_ENV: "production",
  DATABASE_URL,
  ANTHROPIC_API_KEY: "qa-not-a-real-key",
  ANTHROPIC_BASE_URL: `http://127.0.0.1:${PORTS.stub}`,
  FDC_API_KEY: "qa-fdc", FDC_BASE_URL: `http://127.0.0.1:${PORTS.stub}/fdc/v1`, // USDA FoodData Central stand-in
  REVENUECAT_SECRET_KEY: "qa-not-a-real-key",
  REVENUECAT_API_URL: `http://127.0.0.1:${PORTS.stub}`,
  ADMIN_TOKEN: "qa-admin-token-not-a-real-one", CRON_SECRET: "qa-cron-secret-not-a-real-one",
  AI_DAILY_BUDGET_USD: "25", AI_FREE_MONTHLY_BUDGET_USD: "144", AI_MONTHLY_BUDGET_USD: "500", // api/limits.test.mjs counts on these
  PRO_PLAN: "1", // 6.9 ships with the Free vs Pro plan on
  AI_CONSENT_STRICT: "1", // prod since Dec 14 02:30 UTC: no AI until the person said yes (null is refused)
  GOOGLE_CLIENT_IDS: "qa-ios.apps.googleusercontent.com, qa-web.apps.googleusercontent.com",
  RESEND_API_KEY: "qa-not-a-real-key",
  RESEND_API_URL: `http://127.0.0.1:${PORTS.stub}/emails`,
  PORT: String(PORTS.server),
};

/** Empties the QA database and applies the schema with the server's own migration script. */
export async function resetDb() {
  const c = new pg.Client({ connectionString: DATABASE_URL });
  await c.connect();
  await c.query("drop schema if exists public cascade; create schema public;");
  await c.end();
  const r = spawnSync("node", ["scripts/migrate.mjs"], { cwd: SERVER, env: serverEnv, encoding: "utf8" });
  if (r.status !== 0) throw new Error(`migrate failed: ${r.stderr || r.stdout}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  await resetDb();
  if (!existsSync(`${SERVER}.next/BUILD_ID`) || process.env.QA_REBUILD) {
    const b = spawnSync("npx", ["next", "build"], { cwd: SERVER, env: serverEnv, stdio: "inherit" });
    if (b.status !== 0) process.exit(b.status ?? 1);
  }
  // Next itself, not through npx: stopping npx left the real server running (L88).
  const p = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORTS.server), "-H", "127.0.0.1"], { cwd: SERVER, stdio: "inherit",
    env: { ...serverEnv, NODE_OPTIONS: `${process.env.NODE_OPTIONS || ""} --import ${new URL("./apple-keys.mjs", import.meta.url)}` } });
  const stop = () => p.kill("SIGTERM");
  process.on("SIGTERM", stop); process.on("SIGINT", stop);
  p.on("exit", (code) => process.exit(code ?? 0));
}
