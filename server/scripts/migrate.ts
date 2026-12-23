// ---------------------------------------------------------------------------
// scripts/migrate.ts - apply new database migrations.
//
//   npm run db:migrate      (run on every deploy, before starting the server)
//
// Uses OWNER_DATABASE_URL. The running website never holds that account.
// ---------------------------------------------------------------------------

import path from "node:path";
import pg from "pg";
import { runMigrations } from "../src/db/migrate.js";
import { loadEnv, requireEnv } from "./prompt.js";

loadEnv();

async function main() {
  const url = requireEnv("OWNER_DATABASE_URL", "Run `npm run db:setup` first; it writes server/.env.");
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    const result = await runMigrations(client, path.resolve("sql"));
    console.log(`Migrations applied: ${result.applied.join(", ") || "none"}; already in place: ${result.skipped.length}.`);
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
