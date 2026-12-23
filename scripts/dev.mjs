// ---------------------------------------------------------------------------
// scripts/dev.mjs - start the API and the website together for development.
//
//   npm run dev        (from the project root)
//
// Runs `npm run dev` in server/ (API on http://localhost:8080) and in client/
// (website on http://localhost:5173), prefixing each line so you can tell
// them apart. Ctrl+C stops both. No extra npm package is needed.
// ---------------------------------------------------------------------------

import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const children = [];

function start(name, folder, colour) {
  // A fixed command string (no outside input). A shell is needed on Windows,
  // where npm is npm.cmd.
  const child = spawn("npm run dev", {
    cwd: path.join(root, folder),
    shell: true,
    stdio: ["ignore", "pipe", "pipe"],
  });
  const prefix = `\x1b[${colour}m[${name}]\x1b[0m `;
  const print = (stream) => (chunk) => {
    for (const line of String(chunk).split(/\r?\n/)) if (line.trim()) stream.write(prefix + line + "\n");
  };
  child.stdout.on("data", print(process.stdout));
  child.stderr.on("data", print(process.stderr));
  child.on("exit", (code) => {
    console.log(`${prefix}stopped (exit ${code ?? 0})`);
    stopAll();
  });
  children.push(child);
}

let stopping = false;
function stopAll() {
  if (stopping) return;
  stopping = true;
  for (const child of children) if (!child.killed) child.kill();
  setTimeout(() => process.exit(0), 500).unref();
}

process.on("SIGINT", stopAll);
process.on("SIGTERM", stopAll);

start("api", "server", "36");
start("web", "client", "35");
