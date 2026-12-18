import { neon } from "@neondatabase/serverless";
import { Pool } from "pg";

type Query = (text: string, params: unknown[]) => Promise<unknown[]>;
let _query: Query | null = null;

function connect(): Query {
  // Vercel gives preview deployments the same DATABASE_URL as production. A preview must never touch real
  // people's data, so it only runs against PREVIEW_DATABASE_URL (a separate database) or not at all.
  const preview = process.env.VERCEL_ENV === "preview";
  const url = preview ? process.env.PREVIEW_DATABASE_URL : process.env.DATABASE_URL;
  if (!url) throw new Error(preview ? "Preview deployments need PREVIEW_DATABASE_URL (never the production database)" : "DATABASE_URL is not set");
  // Local development and tests use a plain Postgres; production uses Neon over HTTPS.
  if (/@(localhost|127\.0\.0\.1)[:/]/.test(url)) {
    const pool = new Pool({ connectionString: url, max: 1 });
    return async (text, params) => (await pool.query(text, params)).rows;
  }
  const sql = neon(url);
  return async (text, params) => (await sql.query(text, params)) as unknown[];
}

/** Run a parameterized query and get typed rows back. */
export async function q<T = Record<string, unknown>>(text: string, params: unknown[] = []): Promise<T[]> {
  if (!_query) _query = connect();
  return (await _query(text, params)) as T[];
}
