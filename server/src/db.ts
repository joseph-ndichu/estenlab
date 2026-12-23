// ---------------------------------------------------------------------------
// db.ts - the only place that talks to PostgreSQL.
//
// Rule: SQL text never contains a visitor's value. Values travel separately
// as $1, $2, ... (parameterised queries), so SQL injection cannot happen.
//
// Two connection pools, two accounts:
//   app  - tessen_v2_app, can only SELECT (used by every web request)
//   news - tessen_v2_news, can only write news rows (used by the news job)
// ---------------------------------------------------------------------------

import pg from "pg";
import { config } from "./config.js";
import { describeError, log } from "./http/logger.js";

// Return DATE columns as plain "YYYY-MM-DD" text, not JavaScript dates that
// can shift by a day across time zones.
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);

function createPool(connectionString: string, max: number, name: string): pg.Pool {
  const pool = new pg.Pool({
    connectionString,
    max,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    // A slow query must never hold a visitor's request forever.
    statement_timeout: 5_000,
    application_name: `tessen-${name}`,
  });
  // A dropped idle connection (database restart) is logged, not fatal.
  pool.on("error", (error) => log("error", "database pool error", { pool: name, error: describeError(error) }));
  return pool;
}

export const appPool = createPool(config.databaseUrl, 10, "app");

let newsPoolInstance: pg.Pool | null = null;

// Created on first use, so the website alone never needs the news password.
export function newsPool(): pg.Pool {
  if (!config.newsDatabaseUrl) throw new Error("NEWS_DATABASE_URL is not set; the news job cannot write.");
  newsPoolInstance ??= createPool(config.newsDatabaseUrl, 3, "news");
  return newsPoolInstance;
}

let adminPoolInstance: pg.Pool | null = null;

// The admin page's pool, created on first use (tessen_v2_admin).
export function adminPool(): pg.Pool {
  if (!config.adminDatabaseUrl) throw new Error("ADMIN_DATABASE_URL is not set; the admin page is off.");
  adminPoolInstance ??= createPool(config.adminDatabaseUrl, 3, "admin");
  return adminPoolInstance;
}

export async function adminQuery<T extends pg.QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await adminPool().query<T>(sql, params)).rows;
}

// Read with the website's (read-only) account.
export async function query<T extends pg.QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await appPool.query<T>(sql, params)).rows;
}

// Read/write news rows with the news job's account.
export async function newsQuery<T extends pg.QueryResultRow>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await newsPool().query<T>(sql, params)).rows;
}

export async function closePools(): Promise<void> {
  await Promise.allSettled([appPool.end(), newsPoolInstance?.end(), adminPoolInstance?.end()]);
}
