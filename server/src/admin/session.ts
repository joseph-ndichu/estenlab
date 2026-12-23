// ---------------------------------------------------------------------------
// admin/session.ts - who is signed in, and protection for admin requests.
//
// Signing in creates a random 32-byte session token. The browser keeps it in
// a cookie that page scripts cannot read (HttpOnly), that is only sent to our
// own site (SameSite=Strict) and, on the live https site, only over https
// (Secure, with the __Host- prefix). The database stores only a SHA-256 hash
// of the token. A session ends after 30 minutes without activity, after 8
// hours in all, or at sign-out.
//
// Every request that changes something must also come from a page on our own
// site (the Origin check below) - a second guard against cross-site request
// forgery on top of SameSite=Strict.
// ---------------------------------------------------------------------------

import { createHash, randomBytes } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { config } from "../config.js";
import { adminQuery } from "../db.js";
import { HttpError } from "../http/errors.js";

export const SESSION_HOURS = 8; // the longest a session can last
export const IDLE_MINUTES = 30; // a session unused this long ends

// On the live https site the cookie gets the strictest settings.
const httpsSite = config.isProduction && config.siteUrl.startsWith("https://");
export const COOKIE_NAME = httpsSite ? "__Host-tessen_admin" : "tessen_admin";

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

function readCookie(req: Request, name: string): string | null {
  for (const part of (req.headers.cookie ?? "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return value.join("=") || null;
  }
  return null;
}

function setCookie(res: Response, value: string, maxAgeSeconds: number): void {
  const parts = [`${COOKIE_NAME}=${value}`, "Path=/", "HttpOnly", "SameSite=Strict", `Max-Age=${maxAgeSeconds}`];
  if (httpsSite) parts.push("Secure");
  res.setHeader("Set-Cookie", parts.join("; "));
}

export async function startSession(res: Response, adminId: number): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  // Tidy up sessions that have ended (too old, or idle too long).
  await adminQuery(
    "delete from admin_sessions where expires_at < now() or last_seen_at < now() - make_interval(mins => $1)",
    [IDLE_MINUTES],
  );
  await adminQuery(
    "insert into admin_sessions (token_hash, admin_id, expires_at) values ($1, $2, now() + make_interval(hours => $3))",
    [hashToken(token), adminId, SESSION_HOURS],
  );
  setCookie(res, token, SESSION_HOURS * 3600);
}

export async function endSession(req: Request, res: Response): Promise<void> {
  const token = readCookie(req, COOKIE_NAME);
  if (token) await adminQuery("delete from admin_sessions where token_hash = $1", [hashToken(token)]);
  setCookie(res, "", 0);
}

export type SignedIn = { id: number; username: string };

// The signed-in admin, or null. A session counts only if it has not run out
// and was used in the last IDLE_MINUTES; using it now keeps it alive.
export async function currentAdmin(req: Request): Promise<SignedIn | null> {
  const token = readCookie(req, COOKIE_NAME);
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const rows = await adminQuery<SignedIn>(
    `update admin_sessions s set last_seen_at = now()
       from admins a
      where a.id = s.admin_id and s.token_hash = $1 and s.expires_at > now()
        and s.last_seen_at > now() - make_interval(mins => $2)
      returning a.id, a.username`,
    [hashToken(token), IDLE_MINUTES],
  );
  return rows[0] ?? null;
}

// Routes after this need a signed-in admin (res.locals.admin).
export async function requireAdmin(req: Request, res: Response, next: NextFunction): Promise<void> {
  const admin = await currentAdmin(req);
  if (!admin) throw new HttpError(401, "Please sign in.", "signed_out");
  res.locals.admin = admin;
  next();
}

// A request that changes something must come from a page on our own site.
export function sameOrigin(req: Request, _res: Response, next: NextFunction): void {
  if (req.method === "GET" || req.method === "HEAD") return next();
  const origin = req.headers.origin;
  let ok = false;
  if (origin) {
    try {
      ok = new URL(origin).host === req.headers.host || config.allowedOrigins.includes(origin);
    } catch {
      ok = false;
    }
  }
  if (!ok) throw new HttpError(403, "This request must come from the EstenLab admin page.", "bad_origin");
  next();
}

// Record what an admin did (who, what, when, from where).
export async function audit(req: Request, adminId: number | null, action: string, detail = ""): Promise<void> {
  await adminQuery("insert into admin_audit (admin_id, action, detail, ip) values ($1, $2, $3, $4)", [
    adminId,
    action,
    detail.slice(0, 300),
    String(req.ip ?? "").slice(0, 60),
  ]).catch(() => {}); // never let logging break the request
}
