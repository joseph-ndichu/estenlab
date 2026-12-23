// ---------------------------------------------------------------------------
// scripts/news-once.ts - run the news job once, print a summary, exit.
//
//   npm run news:once
//
// Handy to fill the news right after setup, or to run from a system
// scheduler instead of inside the server (set NEWS_SCHEDULER=off then).
// It takes the same lock as the server, so the two never run at once.
// Exits with an error code when the run failed or every publisher failed.
// ---------------------------------------------------------------------------

import { loadEnv } from "./prompt.js";

loadEnv();

// Imported after .env is loaded, because config.ts reads it at import time.
const { closePools } = await import("../src/db.js");
const { runNewsJobSafely } = await import("../src/news/scheduler.js");

const result = await runNewsJobSafely("manual");
if (result) {
  for (const source of result.sources) {
    const status = source.error ? `FAILED: ${source.error}` : `${source.stories} read, ${source.added} new`;
    console.log(`  ${source.publisher.padEnd(20)} ${status}`);
  }
  console.log(`  pictures stored: ${result.pictures}; unused pictures removed: ${result.removed}`);
}
await closePools();
process.exit(!result || result.sources.every((source) => source.error) ? 1 : 0);
