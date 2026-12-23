// ---------------------------------------------------------------------------
// news/scheduler.ts - run the news job on a timer.
//
// Once a few seconds after the server starts, then every
// NEWS_INTERVAL_MINUTES (15-30, default 20).
//
//   * a run never overlaps the previous one
//   * a PostgreSQL advisory lock means only one server process runs it at a
//     time, even with several processes or a manual `npm run news:once`
//   * a failure is logged; it never crashes the server and never stops
//     future runs (the "running" flag is always cleared)
// ---------------------------------------------------------------------------

import type { PoolClient } from "pg";
import { config } from "../config.js";
import { newsPool } from "../db.js";
import { describeError, log } from "../http/logger.js";
import { runNewsJob, type JobResult } from "./job.js";

const LOCK_ID = 7_274_002;
let running = false;
let timers: NodeJS.Timeout[] = [];

// Returns the run's result, or null when it was skipped or failed.
export async function runNewsJobSafely(reason: string): Promise<JobResult | null> {
  if (running) {
    log("info", "news job skipped: the previous run is still going", { reason });
    return null;
  }
  running = true;
  const started = Date.now();
  let client: PoolClient | null = null;
  let locked = false;
  try {
    client = await newsPool().connect();
    locked = (await client.query<{ ok: boolean }>("select pg_try_advisory_lock($1) as ok", [LOCK_ID])).rows[0].ok;
    if (!locked) {
      log("info", "news job skipped: another process is running it", { reason });
      return null;
    }
    log("info", "news job started", { reason });
    const result = await runNewsJob();
    log("info", "news job finished", {
      reason,
      ms: Date.now() - started,
      added: result.sources.reduce((total, source) => total + source.added, 0),
      pictures: result.pictures,
      removedPictures: result.removed,
      failed: result.sources.filter((source) => source.error).map((source) => source.publisher),
    });
    return result;
  } catch (error) {
    log("error", "news job failed", { reason, error: describeError(error) });
    return null;
  } finally {
    // A session-level advisory lock lives as long as the connection. If the
    // unlock fails, destroy the connection instead of returning it to the pool
    // still holding the lock (which would make every later run skip).
    let unlocked = !locked;
    if (client && locked) {
      unlocked = await client
        .query("select pg_advisory_unlock($1)", [LOCK_ID])
        .then(() => true)
        .catch((error: unknown) => {
          log("error", "news job could not release its lock; dropping the connection", { error: describeError(error) });
          return false;
        });
    }
    client?.release(!unlocked);
    running = false;
  }
}

export function startNewsSchedule(): void {
  const first = setTimeout(() => void runNewsJobSafely("startup"), 3_000);
  const repeat = setInterval(() => void runNewsJobSafely("schedule"), config.news.intervalMinutes * 60_000);
  first.unref();
  repeat.unref();
  timers = [first, repeat];
  log("info", "news schedule started", { everyMinutes: config.news.intervalMinutes });
}

export function stopNewsSchedule(): void {
  for (const timer of timers) clearTimeout(timer);
  timers = [];
}
