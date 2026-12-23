// ---------------------------------------------------------------------------
// scripts/prompt.ts - small helpers shared by the command-line scripts.
// ---------------------------------------------------------------------------

import { existsSync } from "node:fs";

// Load server/.env for scripts run by hand (the server does this in config.ts).
export function loadEnv(): void {
  if (existsSync(".env")) process.loadEnvFile(".env");
}

// Ask a question in the terminal without echoing what is typed (passwords).
export function askHidden(question: string): Promise<string> {
  if (!process.stdin.isTTY) {
    return Promise.reject(new Error(`No terminal to ask "${question.trim()}". Set the value as an environment variable.`));
  }
  // Read key by key with the terminal in "raw" mode, so nothing typed is
  // echoed and the question stays visible (readline can redraw over it).
  return new Promise((resolve, reject) => {
    const input = process.stdin;
    process.stdout.write(question);
    input.setRawMode(true);
    input.resume();
    input.setEncoding("utf8");
    let answer = "";
    const finish = (error?: Error) => {
      input.setRawMode(false);
      input.pause();
      input.removeListener("data", onData);
      process.stdout.write("\n");
      if (error) reject(error);
      else resolve(answer.trim());
    };
    const onData = (chunk: string) => {
      for (const character of chunk) {
        if (character === "\r" || character === "\n") return finish();
        if (character === "\u0003") return finish(new Error("Cancelled.")); // Ctrl+C
        if (character === "\u0008" || character === "\u007f") answer = answer.slice(0, -1); // Backspace
        else if (character >= " ") answer += character;
      }
    };
    input.on("data", onData);
  });
}

// Stop with a clear message when a required setting is missing.
export function requireEnv(name: string, hint: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(`\n${name} is not set.\n${hint}\n`);
    process.exit(1);
  }
  return value;
}
