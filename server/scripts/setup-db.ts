// ---------------------------------------------------------------------------
// scripts/setup-db.ts - create the database, its four accounts and tables.
//
//   cd server
//   npm run db:setup
//
// It asks once for the password of PostgreSQL's `postgres` account (the one
// you chose when installing PostgreSQL). It then:
//
//   1. creates four accounts with strong random passwords:
//        tessen_v2_owner  owns the tables (setup, migrate, seed only)
//        tessen_v2_app    the website: read only
//        tessen_v2_news   the news job: news rows only
//        tessen_v2_admin  the admin page: sign-in and reports only
//   2. creates the database `tessen_v2`, owned by tessen_v2_owner
//   3. builds the tables (migrations) and applies the permissions
//   4. proves the website account really cannot write
//   5. writes the four connection addresses into server/.env
//
// Safe to run again: existing things are kept, passwords are renewed and
// server/.env is updated. Non-interactive use (a server, CI): set
// POSTGRES_ADMIN_URL=postgres://postgres:PASSWORD@HOST:5432/postgres
// ---------------------------------------------------------------------------

import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import pg from "pg";
import { runMigrations } from "../src/db/migrate.js";
import { askHidden, loadEnv } from "./prompt.js";

loadEnv();

const DATABASE = "tessen_v2";
const ROLES = {
  owner: "tessen_v2_owner",
  app: "tessen_v2_app",
  news: "tessen_v2_news",
  admin: "tessen_v2_admin",
} as const;

// 24 random bytes in base64url: strong, and safe inside a URL (no / + = @ :).
const newPassword = () => randomBytes(24).toString("base64url");

function connectionUrl(base: URL, user: string, password: string, database: string): string {
  const url = new URL(`postgres://${base.host}/${database}`);
  url.username = user;
  url.password = password;
  return url.href;
}

async function main() {
  console.log("\n=== EstenLab database setup ===\n");

  let adminUrl = process.env.POSTGRES_ADMIN_URL?.trim();
  if (!adminUrl) {
    const password = await askHidden("Password of the PostgreSQL 'postgres' account: ");
    const url = new URL("postgres://127.0.0.1:5432/postgres");
    url.username = "postgres";
    url.password = password;
    adminUrl = url.href;
  }
  const base = new URL(adminUrl);
  const passwords = { owner: newPassword(), app: newPassword(), news: newPassword(), admin: newPassword() };

  // 1. Accounts. Connect to the maintenance database first (ours may not exist).
  const admin = new pg.Client({ connectionString: adminUrl });
  try {
    await admin.connect();
  } catch (error) {
    console.error(
      "\nCould not connect to PostgreSQL. Is the service running, and is the password right?\n" +
        `  (${error instanceof Error ? error.message : String(error)})\n`,
    );
    process.exit(1);
  }

  for (const [key, role] of Object.entries(ROLES) as Array<[keyof typeof ROLES, string]>) {
    const exists = await admin.query("select 1 from pg_roles where rolname = $1", [role]);
    // Role names are our own constants, never user input.
    if (!exists.rowCount) await admin.query(`create role ${role} login`);
    // Least privilege: none of our accounts can create databases or roles.
    await admin.query(`alter role ${role} login nosuperuser nocreatedb nocreaterole noinherit`);
    // format(%L) quotes the password safely, whatever it contains.
    const statement = await admin.query<{ sql: string }>(
      "select format('alter role %I password %L', $1::text, $2::text) as sql",
      [role, passwords[key]],
    );
    await admin.query(statement.rows[0].sql);
    console.log(`  account ${role} ready`);
  }

  // 2. The database.
  const exists = await admin.query("select 1 from pg_database where datname = $1", [DATABASE]);
  if (!exists.rowCount) {
    await admin.query(`create database ${DATABASE} owner ${ROLES.owner} encoding 'UTF8'`);
    console.log(`  database ${DATABASE} created`);
  } else {
    console.log(`  database ${DATABASE} already exists - upgrading it in place`);
  }
  // Only our own accounts may connect to it.
  await admin.query(`revoke connect on database ${DATABASE} from public`);
  await admin.query(`grant connect on database ${DATABASE} to ${Object.values(ROLES).join(", ")}`);
  await admin.end();

  const ownerUrl = connectionUrl(base, ROLES.owner, passwords.owner, DATABASE);
  const appUrl = connectionUrl(base, ROLES.app, passwords.app, DATABASE);
  const newsUrl = connectionUrl(base, ROLES.news, passwords.news, DATABASE);
  const adminDbUrl = connectionUrl(base, ROLES.admin, passwords.admin, DATABASE);

  // 3. Tables and permissions, as the owner.
  const owner = new pg.Client({ connectionString: ownerUrl });
  await owner.connect();
  const result = await runMigrations(owner, path.resolve("sql"));
  await owner.end();
  console.log(`  migrations applied: ${result.applied.join(", ") || "none"} (already in place: ${result.skipped.length})`);

  // 4. Prove the website account is read only.
  const app = new pg.Client({ connectionString: appUrl });
  await app.connect();
  let refused = false;
  try {
    await app.query("delete from reports where false");
  } catch {
    refused = true;
  }
  await app.end();
  if (!refused) {
    console.error("\nThe website account was able to write. Stopping - check sql/grants.sql.\n");
    process.exit(1);
  }
  console.log("  website account is read only (a write was refused, as intended)");

  // 5. server/.env
  writeEnv({ DATABASE_URL: appUrl, NEWS_DATABASE_URL: newsUrl, ADMIN_DATABASE_URL: adminDbUrl, OWNER_DATABASE_URL: ownerUrl });
  console.log("\nDone. The connection details are in server/.env (never commit that file).");
  console.log("Next: npm run db:seed\n");
}

// Put the values into server/.env, starting from .env.example when needed.
function writeEnv(values: Record<string, string>) {
  const file = path.resolve(".env");
  let text = existsSync(file) ? readFileSync(file, "utf8") : readFileSync(path.resolve(".env.example"), "utf8");
  for (const [key, value] of Object.entries(values)) {
    const line = `${key}=${value}`;
    // eslint-disable-next-line security/detect-non-literal-regexp -- key is one of our own setting names
    const pattern = new RegExp(`^${key}=.*$`, "m");
    text = pattern.test(text) ? text.replace(pattern, () => line) : `${text.trimEnd()}\n${line}\n`;
  }
  writeFileSync(file, text, { mode: 0o600 });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
