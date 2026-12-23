// ---------------------------------------------------------------------------
// index.ts - the entry point. Start reading the server here.
//
//   1. build the app
//   2. check the database early, so a wrong password is obvious
//   3. listen (on 127.0.0.1 by default: this computer only); exit if that fails
//   4. once listening, start the news schedule
//   5. on Ctrl+C / SIGTERM: stop taking requests, finish the ones in flight,
//      close the database connections, exit
// ---------------------------------------------------------------------------

import { createApp } from "./app.js";
import { config } from "./config.js";
import { appPool, closePools } from "./db.js";
import { describeError, log } from "./http/logger.js";
import { startNewsSchedule, stopNewsSchedule } from "./news/scheduler.js";

async function main() {
  const app = createApp();

  try {
    await appPool.query("select 1");
  } catch (error) {
    log("error", "cannot reach the database", {
      error: describeError(error),
      hint: "Is PostgreSQL running? Did you run `npm run db:setup` in server/?",
    });
    process.exit(1);
  }

  // Express 5 hands listen errors (port in use, no permission) to this
  // callback. Without the check the process would log "listening", start the
  // news schedule and keep running with no web server.
  const server = app.listen(config.port, config.host, (error?: Error) => {
    if (error) {
      log("error", "cannot start the web server", {
        error: describeError(error),
        hint: "Is another program already using this port? Change PORT in server/.env.",
      });
      void closePools().finally(() => process.exit(1));
      return;
    }
    log("info", "server listening", {
      url: `http://${config.host === "0.0.0.0" ? "localhost" : config.host}:${config.port}`,
      env: config.env,
      website: config.serveClient ? "served here" : "run the client dev server (port 5173)",
    });
    // Behind a proxy or CDN every visitor appears to come from the proxy's
    // address, so they would all share one rate limit.
    if (config.isProduction && config.trustProxy === 0) {
      log("warn", "TRUST_PROXY is 0", {
        hint: "If a proxy or CDN sits in front of this server, set TRUST_PROXY to the number of proxies, or all visitors share one rate limit.",
      });
    }
    if (config.news.scheduler) startNewsSchedule();
  });
  // Slow clients cannot hold connections open forever.
  server.requestTimeout = 30_000;
  server.headersTimeout = 20_000;

  let stopping = false;
  const stop = (signal: string) => {
    if (stopping) return;
    stopping = true;
    log("info", "shutting down", { signal });
    stopNewsSchedule();
    setTimeout(() => process.exit(0), 10_000).unref(); // at most 10 s
    server.close(() => void closePools().then(() => process.exit(0)));
  };
  process.on("SIGINT", () => stop("SIGINT"));
  process.on("SIGTERM", () => stop("SIGTERM"));
  process.on("unhandledRejection", (reason) => log("error", "unhandled promise rejection", { error: describeError(reason) }));
}

void main();
