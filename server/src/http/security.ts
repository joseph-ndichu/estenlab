// ---------------------------------------------------------------------------
// http/security.ts - security headers and CORS for every response.
//
// The same policy v1 sent from its Worker (worker/security.mjs), written by
// hand so no extra package is needed:
//   * scripts, styles, pictures, fonts and connections: our own origin only
//   * no inline or eval JavaScript
//   * the page cannot be framed; no plugins; no camera/microphone/location
// `style-src-attr 'unsafe-inline'` is kept from v1: the PDF reader positions
// its text layer with style attributes. Scripts stay strictly 'self'.
// ---------------------------------------------------------------------------

import type { NextFunction, Request, Response } from "express";
import { config } from "../config.js";

// "https only" instructions are sent only when the site really runs on https
// (production with an https SITE_URL). On http://localhost they would break
// every page load.
const httpsSite = config.isProduction && config.siteUrl.startsWith("https://");

const contentSecurityPolicy = [
  "default-src 'none'",
  "script-src 'self'",
  "script-src-attr 'none'",
  "style-src 'self'",
  "style-src-elem 'self'",
  "style-src-attr 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "media-src 'none'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(httpsSite ? ["upgrade-insecure-requests"] : []),
].join("; ");

export const securityHeaders: Record<string, string> = {
  "Content-Security-Policy": contentSecurityPolicy,
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "same-origin",
  "Permissions-Policy":
    "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), display-capture=(), accelerometer=(), gyroscope=(), magnetometer=(), fullscreen=(self)",
  "Cross-Origin-Opener-Policy": "same-origin",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Origin-Agent-Cluster": "?1",
  "X-Permitted-Cross-Domain-Policies": "none",
  "X-XSS-Protection": "0",
  // HSTS tells browsers "https only from now on".
  ...(httpsSite ? { "Strict-Transport-Security": "max-age=31536000; includeSubDomains" } : {}),
  // Keep the site out of search engines until you decide to launch (v1 rule).
  ...(config.publicIndexing ? {} : { "X-Robots-Tag": "noindex, nofollow, nosnippet" }),
};

export function applySecurityHeaders(_req: Request, res: Response, next: NextFunction): void {
  for (const [name, value] of Object.entries(securityHeaders)) res.setHeader(name, value);
  next();
}

// CORS: only our own front end may call the API from a browser. A request
// from any other web page gets no permission header, so the browser blocks
// it from reading the answer. Same-origin requests send no Origin and pass.
export function cors(req: Request, res: Response, next: NextFunction): void {
  const origin = req.headers.origin;
  if (origin && config.allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Methods", "GET, HEAD");
    res.status(204).end();
    return;
  }
  next();
}

// The API is read-only: anything other than GET/HEAD is refused.
export function readOnly(req: Request, res: Response, next: NextFunction): void {
  if (req.method === "GET" || req.method === "HEAD" || req.method === "OPTIONS") return next();
  res.setHeader("Allow", "GET, HEAD");
  res.status(405).json({ error: "Method not allowed", code: "method_not_allowed" });
}
