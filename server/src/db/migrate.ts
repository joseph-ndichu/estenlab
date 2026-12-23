// ---------------------------------------------------------------------------
// db/migrate.ts - apply each sql/migrations/NNN_name.sql exactly once.
//
//   * applied files are recorded in `schema_migrations`
//   * each file runs in a transaction: it applies completely or not at all
//   * a checksum refuses a migration that was edited after it ran
//   * an advisory lock stops two deploys migrating at the same time
//   * sql/grants.sql is re-applied afterwards, so permissions stay right
// ---------------------------------------------------------------------------

import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import type pg from "pg";

const LOCK_ID = 7_274_001;

export type MigrationResult = { applied: string[]; skipped: string[] };

function checksum(sql: string): string {
  // Windows and Linux line endings give the same checksum.
  return createHash("sha256").update(sql.replace(/\r\n/g, "\n")).digest("hex");
}

export async function runMigrations(client: pg.Client, sqlFolder: string): Promise<MigrationResult> {
  await client.query("select pg_advisory_lock($1)", [LOCK_ID]);
  try {
    await client.query(`create table if not exists schema_migrations (
      name text primary key, checksum text not null, applied_at timestamptz not null default now())`);

    const done = new Map(
      (await client.query<{ name: string; checksum: string }>("select name, checksum from schema_migrations")).rows.map(
        (row) => [row.name, row.checksum],
      ),
    );

    const folder = path.join(sqlFolder, "migrations");
    const files = readdirSync(folder).filter((name) => /^\d{3}_[a-z0-9_]+\.sql$/.test(name)).sort();
    const result: MigrationResult = { applied: [], skipped: [] };

    for (const name of files) {
      const sql = readFileSync(path.join(folder, name), "utf8");
      const sum = checksum(sql);
      const previous = done.get(name);
      if (previous) {
        if (previous !== sum) throw new Error(`Migration ${name} was edited after it ran. Revert it and add a new migration.`);
        result.skipped.push(name);
        continue;
      }
      await client.query("begin");
      try {
        await client.query(sql);
        await client.query("insert into schema_migrations (name, checksum) values ($1, $2)", [name, sum]);
        await client.query("commit");
        result.applied.push(name);
      } catch (error) {
        await client.query("rollback");
        throw new Error(`Migration ${name} failed: ${error instanceof Error ? error.message : String(error)}`, { cause: error });
      }
    }

    await client.query(readFileSync(path.join(sqlFolder, "grants.sql"), "utf8"));
    return result;
  } finally {
    await client.query("select pg_advisory_unlock($1)", [LOCK_ID]);
  }
}
