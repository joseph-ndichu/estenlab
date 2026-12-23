// ---------------------------------------------------------------------------
// admin/session.ts - who is signed in, and protection for admin requests.
// Ported from server/src/admin/session.ts to Pages Functions + D1.
//
// Signing in creates a random 32-byte session token. The browser keeps it in
// a cookie that page scripts cannot read (HttpOnly), that is only sent to
// our own site (SameSite=Strict) and only over https (Secure; on the live
// site the cookie carries the __Host- prefix, the strictest form). The
// database stores only a SHA-256 hash of the token. A session ends after 30
// minutes without activity, after 8 hours in all, or at sign-out.
//
// Every request that changes something must also come from a page on our own
// site (the Origin check) - a second guard against cross-site request
// forgery on top of SameSite=Strict.
// ---------------------------------------------------------------------------

import type { Env } from "../types.js";

export const SESSION_HOURS = 8; // the longest a session can last
export const IDLE_MINUTES = 30; // a session unused this long ends

const iso = (offsetMs = 0) => new Date(Date.now() + offsetMs).toISOString().replace(/\.\d{3}Z$/, "Z");

export function cookieName(request: Request): string {
  const https = new URL(request.url).protocol === "https:";
  return https ? "__Host-estenlab_admin" : "estenlab_admin";
}

export function readCookie(request: Request, name: string): string | null {
  for (const part of (request.headers.get("cookie") ?? "").split(";")) {
    const [key, ...value] = part.trim().split("=");
    if (key === name) return value.join("=") || null;
  }
  return null;
}

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function cookieHeader(request: Request, token: string, maxAgeSeconds: number): string {
  const parts = [`${cookieName(request)}=${token}`, "Path=/", "HttpOnly", "SameSite=Strict", `Max-Age=${maxAgeSeconds}`];
  if (new URL(request.url).protocol === "https:") parts.push("Secure");
  return parts.join("; ");
}

export async function startSession(env: Env, request: Request, adminId: number): Promise<string> {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const token = base64url(bytes);
  // Tidy up sessions that have ended (too old, or idle too long).
  await env.DB.prepare("delete from admin_sessions where absolute_expires_at < ?1 or last_seen_at < ?2")
    .bind(iso(), iso(-IDLE_MINUTES * 60_000))
    .run();
  await env.DB.prepare(
    "insert into admin_sessions (token_hash, admin_id, absolute_expires_at) values (?1, ?2, ?3)",
  )
    .bind(await sha256Hex(token), adminId, iso(SESSION_HOURS * 3_600_000))
    .run();
  return cookieHeader(request, token, SESSION_HOURS * 3600);
}

export async function endSession(env: Env, request: Request): Promise<string> {
  const token = readCookie(request, cookieName(request));
  if (token) await env.DB.prepare("delete from admin_sessions where token_hash = ?1").bind(await sha256Hex(token)).run();
  return `${cookieName(request)}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;
}

export type SignedIn = { id: number; username: string };

// The signed-in admin, or null. A session counts only if it has not run out
// and was used in the last IDLE_MINUTES; using it now keeps it alive.
export async function currentAdmin(env: Env, request: Request): Promise<SignedIn | null> {
  const token = readCookie(request, cookieName(request));
  if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const tokenHash = await sha256Hex(token);
  const row = await env.DB.prepare(
    `select u.id, u.username from admin_sessions s join admin_users u on u.id = s.admin_id
      where s.token_hash = ?1 and s.absolute_expires_at > ?2 and s.last_seen_at > ?3`,
  )
    .bind(tokenHash, iso(), iso(-IDLE_MINUTES * 60_000))
    .first<{ id: number; username: string }>();
  if (!row) return null;
  await env.DB.prepare("update admin_sessions set last_seen_at = ?1 where token_hash = ?2")
    .bind(iso(), tokenHash)
    .run();
  return row;
}

// A request that changes something must come from a page on our own site.
export function sameOriginOk(request: Request): boolean {
  if (request.method === "GET" || request.method === "HEAD") return true;
  const origin = request.headers.get("origin");
  if (!origin) return false;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

// Record what an admin did (who, what, when, from where). Never let
// logging break the request.
export async function audit(env: Env, request: Request, actor: string, action: string, detail = ""): Promise<void> {
  await env.DB.prepare("insert into admin_audit (actor, action, detail, ip) values (?1, ?2, ?3, ?4)")
    .bind(actor, action, detail.slice(0, 300), (request.headers.get("cf-connecting-ip") ?? "").slice(0, 60))
    .run()
    .catch(() => {});
}

function base64url(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
