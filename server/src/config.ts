// ---------------------------------------------------------------------------
// config.ts - read and check every setting once, at startup.
//
// Secrets (database passwords) come from environment variables, never from
// code. For local development they live in server/.env, which Node loads by
// itself (process.loadEnvFile - no extra package). `npm run db:setup` writes
// that file for you. It is in .gitignore and must never be committed.
//
// A missing or wrong value stops the server with a clear message: a server
// that refuses to start is far easier to fix than a half-configured one.
// ---------------------------------------------------------------------------

import { existsSync } from "node:fs";
import path from "node:path";
import { z } from "zod";

// Load server/.env for local development. Variables already set in the real
// environment (a host, Docker, CI) win over the file.
if (process.env.NODE_ENV !== "test" && existsSync(".env")) process.loadEnvFile(".env");

const onOff = z
  .enum(["on", "off", "true", "false", "1", "0"])
  .transform((value) => value === "on" || value === "true" || value === "1");

const postgresUrl = (name: string) =>
  z
    .string({ error: `${name} is missing. Run \`npm run db:setup\` (it writes server/.env).` })
    .min(1, `${name} is missing. Run \`npm run db:setup\` (it writes server/.env).`)
    .refine((value) => /^postgres(ql)?:\/\//.test(value), `${name} must start with postgres://`);

const schema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  // 127.0.0.1 = reachable only from this computer. Change it deliberately.
  HOST: z.string().default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65535).default(8080),

  // The website's account: READ ONLY (see sql/grants.sql).
  DATABASE_URL: postgresUrl("DATABASE_URL"),
  // The news job's account: may write news rows only.
  NEWS_DATABASE_URL: z.string().optional(),
  // The admin page's account: sign-in and reports only. Without it, the
  // admin page is switched off.
  ADMIN_DATABASE_URL: z.string().optional(),
  // Where uploaded report PDFs are kept, and the largest upload accepted.
  DOCUMENTS_DIR: z.string().default("data/documents"),
  UPLOAD_MAX_MB: z.coerce.number().int().min(1).max(100).default(25),

  // The public https address, e.g. https://estenlab.com. Empty: no canonical
  // links, Open Graph URLs or sitemap are written (nothing fake).
  SITE_URL: z.string().default(""),
  // Let search engines index the site. Off until you launch publicly (v1 rule).
  PUBLIC_INDEXING: onOff.default(false),

  // Browser origins allowed to call the API (comma-separated). In production
  // the site and API share one origin, so this matters for development only.
  ALLOWED_ORIGINS: z.string().default("http://localhost:5173,http://127.0.0.1:5173"),
  // Number of proxies in front of the app. 0 = none (local), so a visitor
  // cannot fake their address with an X-Forwarded-For header.
  TRUST_PROXY: z.coerce.number().int().min(0).max(5).default(0),

  // Serve the built React app from this server (on in production).
  SERVE_CLIENT: onOff.optional(),
  CLIENT_DIST: z.string().default("../client/dist"),

  // The news job: runs inside this process every NEWS_INTERVAL_MINUTES.
  NEWS_SCHEDULER: onOff.default(true),
  NEWS_INTERVAL_MINUTES: z.coerce.number().int().min(15).max(30).default(20),
  NEWS_IMAGE_DIR: z.string().default("data/news-images"),
  ARTICLE_IMAGE_DIR: z.string().default("data/article-images"),

  // Public contact details for the Contact page. Kept here, not in the code,
  // so they never enter the repository. Empty = that button is hidden.
  CONTACT_EMAIL: z.union([z.literal(""), z.email("CONTACT_EMAIL must be an email address")]).default(""),
  // eslint-disable-next-line security/detect-unsafe-regex -- linear: one optional group of digits
  CONTACT_WHATSAPP: z.string().regex(/^(\+\d{8,15})?$/, "CONTACT_WHATSAPP must look like +254700000000").default(""),
  CONTACT_GITHUB: z
    .string()
    // eslint-disable-next-line security/detect-unsafe-regex -- linear: one optional group, bounded length
    .regex(/^(https:\/\/github\.com\/[A-Za-z0-9-]{1,39})?$/, "CONTACT_GITHUB must look like https://github.com/name")
    .default(""),
  CONTACT_FIVERR: z
    .string()
    // eslint-disable-next-line security/detect-unsafe-regex -- linear: one optional group, bounded length
    .regex(/^(https:\/\/www\.fiverr\.com\/[A-Za-z0-9_]{1,40})?$/, "CONTACT_FIVERR must look like https://www.fiverr.com/name")
    .default(""),

  LOG_LEVEL: z.enum(["debug", "info", "warn", "error"]).default("info"),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  console.error("Configuration problem:");
  for (const issue of parsed.error.issues) console.error(`  ${issue.path.join(".")}: ${issue.message}`);
  process.exit(1);
}
const env = parsed.data;

if (env.NEWS_SCHEDULER && !env.NEWS_DATABASE_URL) {
  console.error("Configuration problem:\n  NEWS_DATABASE_URL is missing (needed while NEWS_SCHEDULER=on).");
  process.exit(1);
}

// "https://estenlab.com" -> "https://estenlab.com/". Only https is accepted
// in production; plain http is allowed for local testing only.
function normaliseSiteUrl(value: string, production: boolean): string {
  if (!value.trim()) return "";
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    console.error("Configuration problem:\n  SITE_URL is not a valid address.");
    process.exit(1);
  }
  const allowed = production ? ["https:"] : ["https:", "http:"];
  if (!allowed.includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    console.error(`Configuration problem:\n  SITE_URL must be a plain ${production ? "https" : "http(s)"} address.`);
    process.exit(1);
  }
  url.pathname = url.pathname.replace(/\/+$/, "") + "/";
  return url.href;
}

const isProduction = env.NODE_ENV === "production";

export const config = {
  env: env.NODE_ENV,
  isProduction,
  host: env.HOST,
  port: env.PORT,
  databaseUrl: env.DATABASE_URL,
  newsDatabaseUrl: env.NEWS_DATABASE_URL ?? "",
  adminDatabaseUrl: env.ADMIN_DATABASE_URL ?? "",
  documentsDir: path.resolve(env.DOCUMENTS_DIR),
  articleImageDir: path.resolve(env.ARTICLE_IMAGE_DIR),
  uploadMaxBytes: env.UPLOAD_MAX_MB * 1024 * 1024,
  siteUrl: normaliseSiteUrl(env.SITE_URL, isProduction),
  publicIndexing: env.PUBLIC_INDEXING,
  allowedOrigins: env.ALLOWED_ORIGINS.split(",").map((origin) => origin.trim()).filter(Boolean),
  trustProxy: env.TRUST_PROXY,
  serveClient: env.SERVE_CLIENT ?? isProduction,
  // Paths are relative to the folder the server starts in (server/).
  clientDist: path.resolve(env.CLIENT_DIST),
  logLevel: env.LOG_LEVEL,
  contact: {
    email: env.CONTACT_EMAIL || null,
    whatsapp: env.CONTACT_WHATSAPP || null,
    github: env.CONTACT_GITHUB || null,
    fiverr: env.CONTACT_FIVERR || null,
  },
  news: {
    scheduler: env.NEWS_SCHEDULER,
    intervalMinutes: env.NEWS_INTERVAL_MINUTES,
    imageDir: path.resolve(env.NEWS_IMAGE_DIR),
  },
};
