// ---------------------------------------------------------------------------
// http/errors.ts - one safe way to fail.
//
// Visitors get a short, safe message and a code. They never see a stack
// trace, a table name or a database error. The full detail goes to the log.
// ---------------------------------------------------------------------------

import type { NextFunction, Request, Response } from "express";
import { describeError, log } from "./logger.js";

// An error we raise on purpose, with a status we chose.
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code = "request_error",
  ) {
    super(message);
  }
}

// Any /api address that does not exist.
export function apiNotFound(_req: Request, res: Response): void {
  res.status(404).json({ error: "Not found", code: "not_found" });
}

// The last middleware: decides what the caller is told.
export function errorHandler(error: unknown, req: Request, res: Response, _next: NextFunction): void {
  if (res.headersSent) return;

  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message, code: error.code });
    return;
  }

  // Express's own body-parser errors (too large, malformed) are safe to name.
  const status = (error as { status?: number }).status;
  if (status === 400 || status === 413) {
    res.status(status).json({ error: status === 413 ? "Request too large" : "Malformed request", code: "bad_request" });
    return;
  }

  log("error", "unhandled error", {
    requestId: res.locals.requestId,
    method: req.method,
    path: req.path,
    error: describeError(error),
    stack: error instanceof Error ? error.stack?.split("\n").slice(0, 6).join(" | ") : undefined,
  });
  res.status(500).json({ error: "Something went wrong. Please try again.", code: "server_error" });
}
