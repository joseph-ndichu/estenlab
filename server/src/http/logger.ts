// ---------------------------------------------------------------------------
// http/logger.ts - structured logs: one line of JSON per event.
//
// Easy to read in a terminal and easy for any log platform to search when
// investigating an incident. What a visitor typed into a search box is
// never logged (only its length is).
// ---------------------------------------------------------------------------

type Level = "debug" | "info" | "warn" | "error";

const rank: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };

// Read directly from the environment so this file has no dependencies and
// can be used by the scripts too.
const configured = process.env.LOG_LEVEL as Level | undefined;
const threshold: Level = configured && configured in rank ? configured : "info";

export function log(level: Level, message: string, fields: Record<string, unknown> = {}): void {
  if (rank[level] < rank[threshold]) return;
  const line = JSON.stringify({ time: new Date().toISOString(), level, message, ...fields });
  if (level === "error" || level === "warn") console.error(line);
  else console.log(line);
}

// A short, safe description of an error for the logs (no stack for users).
export function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
