// ---------------------------------------------------------------------------
// scripts/admin-create.ts - create an admin account, or set a new password.
//
//   npm run admin:create
//
// Asks for a username and a password (typed twice, never shown on screen).
// Running it again for the same username sets a new password and signs that
// admin out everywhere. Uses OWNER_DATABASE_URL: admin accounts can only be
// made from this computer's terminal, never from the website.
// ---------------------------------------------------------------------------

import { createInterface } from "node:readline/promises";
import pg from "pg";
import { hashPassword, passwordProblem, PASSWORD_RULE } from "../src/admin/passwords.js";
import { askHidden, loadEnv, requireEnv } from "./prompt.js";

loadEnv();

async function askVisible(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  try {
    return (await rl.question(question)).trim();
  } finally {
    rl.close();
  }
}

async function main() {
  const url = requireEnv("OWNER_DATABASE_URL", "Run `npm run db:setup` first; it writes server/.env.");
  console.log("\n=== Create an EstenLab admin account ===\n");

  const username = (await askVisible("Username (letters, numbers, . _ -): ")).toLowerCase();
  if (!/^[a-z0-9._-]{3,40}$/.test(username)) {
    console.error("The username must be 3-40 characters: letters, numbers, dot, underscore or hyphen.");
    process.exit(1);
  }
  const password = await askHidden(`Password (${PASSWORD_RULE}): `);
  const problem = passwordProblem(password);
  if (problem) {
    console.error(problem);
    process.exit(1);
  }
  // eslint-disable-next-line security/detect-possible-timing-attacks -- compares the two passwords the admin just typed, locally
  if ((await askHidden("Type the password again: ")) !== password) {
    console.error("The two passwords are different. Nothing was changed.");
    process.exit(1);
  }

  const hash = await hashPassword(password);
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  const { rows } = await client.query<{ id: number; inserted: boolean }>(
    `insert into admins (username, password_hash) values ($1, $2)
     on conflict (username) do update set password_hash = excluded.password_hash,
       failed_attempts = 0, locked_until = null
     returning id, (xmax = 0) as inserted`,
    [username, hash],
  );
  // A new password signs the account out of every browser.
  await client.query("delete from admin_sessions where admin_id = $1", [rows[0].id]);
  await client.end();
  console.log(rows[0].inserted ? `\nAdmin "${username}" created.` : `\nNew password set for "${username}".`);
  console.log("Sign in at http://localhost:5173/admin (or /admin on your live site).\n");
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
