// ---------------------------------------------------------------------------
// http/middleware.ts - small pieces every request passes through.
//
//   requestLog  - gives each request an id and logs one line when it ends
//   rateLimit   - stops abuse and scraping (per caller, per minute)
//   validate    - checks input with Zod before a route ever sees it
//   revalidate  - library answers are always checked for changes (ETag)
// ---------------------------------------------------------------------------

import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";
import { HttpError } from "./errors.js";
import { log } from "./logger.js";

export function requestLog(req: Request, res: Response, next: NextFunction): void {
  const requestId = randomUUID();
  const started = performance.now();
  res.locals.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);
  res.on("finish", () => {
    log("info", "request", {
      requestId,
      method: req.method,
      path: req.path, // the path only: query strings (search terms) are not logged
      status: res.statusCode,
      ms: Math.round(performance.now() - started),
      ip: req.ip,
      searchLength: res.locals.searchLength,
    });
  });
  next();
}

// A fixed one-minute window per caller, kept in memory. Right for a single
// server process. With several servers behind a load balancer, also limit at
// the proxy - each process only counts its own traffic.
type Bucket = { count: number; resetAt: number };
const allLimiters: Array<Map<string, Bucket>> = [];

// Forget finished windows once a minute, so memory stays flat under a scan.
setInterval(() => {
  const now = Date.now();
  for (const buckets of allLimiters) for (const [key, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(key);
}, 60_000).unref();

export function rateLimit(max: number, windowMs = 60_000) {
  const buckets = new Map<string, Bucket>();
  allLimiters.push(buckets);
  return (req: Request, res: Response, next: NextFunction): void => {
    const caller = req.ip ?? "unknown";
    const now = Date.now();
    let bucket = buckets.get(caller);
    if (!bucket || bucket.resetAt <= now) {
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(caller, bucket);
    }
    bucket.count += 1;
    if (bucket.count > max) {
      res.setHeader("Retry-After", String(Math.ceil((bucket.resetAt - now) / 1000)));
      next(new HttpError(429, "Too many requests. Please wait a moment and try again.", "rate_limited"));
      return;
    }
    next();
  };
}

// Check req.query or req.params against a Zod schema. A failure stops here
// with a 400; the route receives only clean values, in res.locals.input.
export function validate<T>(where: "query" | "params", schema: ZodType<T>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[where]);
    if (!result.success) {
      const issue = result.error.issues[0];
      next(new HttpError(400, `Invalid ${issue?.path.join(".") || "input"}: ${issue?.message ?? "not valid"}`, "invalid_input"));
      return;
    }
    res.locals.input = { ...(res.locals.input ?? {}), ...(result.data as object) };
    next();
  };
}

// Library answers: the browser may keep a copy, but must check with us before
// using it ("no-cache"). Unchanged answers cost a tiny 304 (Express's ETag),
// and a newly published report shows up at once - never minutes later.
export function revalidate(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader("Cache-Control", "no-cache");
  next();
}
