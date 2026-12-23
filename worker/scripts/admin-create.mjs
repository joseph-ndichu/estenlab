#!/usr/bin/env node
// ---------------------------------------------------------------------------
// scripts/admin-create.mjs - create an admin account (or reset a password).
//
// Run from the worker/ directory:
//   npm run admin:create            writes to the remote D1 database
//   npm run admin:create -- --local writes to the local database instead
//
// The password is never stored. It is stretched in two stages (see
// src/admin/passwords.ts): stage one runs the same PBKDF2 the admin page
// runs in the browser, stage two is the value the Worker checks. The pepper
// and iteration counts are read from shared/site.ts (adminPasswordKeys), so
// there is one source of truth.
// ---------------------------------------------------------------------------

import { webcrypto as crypto } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import process from "node:process";
import readline from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { fileURLToPath } from "node:url";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const workerDir = path.dirname(scriptDir);
const projectRoot = path.dirname(workerDir);
const local = process.argv.includes("--local");

// Read adminPasswordKeys out of shared/site.ts (single source of truth).
const siteSource = readFileSync(path.join(projectRoot, "shared", "site.ts"), "utf8");
const keysBlock = /export const adminPasswordKeys = \{([\s\S]*?)\} as const;/.exec(siteSource);
if (!keysBlock) {
  console.error("Could not find adminPasswordKeys in shared/site.ts.");
  process.exit(1);
}
const readKey = (name) => {
  const value = new RegExp(`${name}:\\s*"([^"]+)"|${name}:\\s*([\\d_]+)`).exec(keysBlock[1]);
  if (!value) throw new Error(`adminPasswordKeys.${name} is missing.`);
  return value[1] ?? Number(value[2].replace(/_/g, ""));
};
const pepper = readKey("pepper");
const clientIterations = readKey("clientIterations");
const serverIterations = readKey("serverIterations");

const encoder = new TextEncoder();

async function pbkdf2(passwordBytes, salt, iterations) {
  const key = await crypto.subtle.importKey("raw", passwordBytes, "PBKDF2", false, ["deriveBits"]);
  return crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256);
}

const toHex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, "0")).join("");
const toBase64 = (bytes) => Buffer.from(bytes).toString("base64");

async function main() {
  let [username, password] = [process.env.ESTENLAB_ADMIN_USER, process.env.ESTENLAB_ADMIN_PASS];
  if (!username || !password) {
    const rl = readline.createInterface({ input: stdin, output: stdout });
    username = (await rl.question("Username: ")).trim();
    password = await rl.question("Password (at least 12 characters): ");
    rl.close();
  }
  if (!/^[a-zA-Z0-9_.-]{1,40}$/.test(username ?? "")) {
    console.error("The username must be 1-40 letters, numbers, dots, dashes or underscores.");
    process.exit(1);
  }
  if ((password ?? "").length < 12) {
    console.error("The password must be at least 12 characters.");
    process.exit(1);
  }

  // Stage one (what the browser does at sign-in), then stage two (what the
  // Worker stores and checks against).
  const clientKeyBytes = new Uint8Array(await pbkdf2(encoder.encode(password), encoder.encode(pepper), clientIterations));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await pbkdf2(clientKeyBytes, salt, serverIterations);
  const hash = `pbkdf2$${serverIterations}$${toBase64(salt)}$${toBase64(new Uint8Array(key))}`;

  const sql =
    `insert into admin_users (username, password_hash) values ('${username.replace(/'/g, "''")}', '${hash}')\n` +
    `  on conflict (username) do update set password_hash = excluded.password_hash,\n` +
    `    failed_attempts = 0, locked_until = null;\n`;
  const sqlFile = path.join(workerDir, "admin.sql");
  writeFileSync(sqlFile, sql);

  const wrangler = path.join(workerDir, "node_modules", "wrangler", "bin", "wrangler.js");
  execFileSync(
    process.execPath,
    [
      wrangler,
      "--config",
      // Local runs use the Pages project's config (same local database the
      // preview server uses); remote runs use the Worker's config.
      local ? "wrangler.jsonc" : path.join("worker", "wrangler.jsonc"),
      "d1",
      "execute",
      "estenlab",
      local ? "--local" : "--remote",
      "--file",
      sqlFile,
    ],
    { cwd: projectRoot, stdio: "inherit" },
  );
  console.log(`Admin "${username}" saved to the ${local ? "local" : "remote"} database.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
