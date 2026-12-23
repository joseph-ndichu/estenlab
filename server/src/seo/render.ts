// ---------------------------------------------------------------------------
// seo/render.ts - send the React app with the right <head> already written.
//
// v1 baked a title, description, canonical link, Open Graph tags and
// schema.org data into each static page, so search engines and link
// previews (WhatsApp, LinkedIn...) saw them without running JavaScript.
// Here the server looks the page up, writes those tags into index.html
// (between <!--seo:start--> and <!--seo:end-->) and answers a missing page
// with a real 404 status.
// ---------------------------------------------------------------------------

import { readFileSync } from "node:fs";
import path from "node:path";
import type { NextFunction, Request, Response } from "express";
import {
  articleMeta,
  categoryMeta,
  pageMeta,
  reportMeta,
  structuredData,
  type PageMeta,
} from "../../../shared/seo.js";
import { draftPages, site } from "../../../shared/site.js";
import { config } from "../config.js";
import { describeError, log } from "../http/logger.js";
import { findArticle } from "../articles/articles.js";
import { findCategory, findReport } from "../library/queries.js";
import { SLUG } from "../library/schemas.js";

const START = "<!--seo:start-->";
const END = "<!--seo:end-->";

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function renderHead(meta: PageMeta, base: string): string {
  const image = `${site.name} | cybersecurity research and consulting`;
  const tags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}">`,
    `<meta name="author" content="${escapeHtml(site.name)}">`,
    `<meta name="robots" content="${escapeHtml(meta.robots)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${escapeHtml(site.name)}">`,
    `<meta property="og:locale" content="${site.locale}">`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}">`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${escapeHtml(image)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}">`,
    `<meta name="twitter:image:alt" content="${escapeHtml(image)}">`,
  ];
  // Absolute addresses only when SITE_URL is configured - never invented.
  if (base) {
    const canonical = new URL(meta.path.replace(/^\//, ""), base).href;
    const cover = new URL("assets/social-cover-estenlab.png", base).href;
    tags.push(
      `<link rel="canonical" href="${escapeHtml(canonical)}">`,
      `<meta property="og:url" content="${escapeHtml(canonical)}">`,
      `<meta property="og:image" content="${escapeHtml(cover)}">`,
      `<meta name="twitter:image" content="${escapeHtml(cover)}">`,
    );
  }
  // JSON inside <script>: "<" is escaped so no value can close the tag.
  const json = JSON.stringify(structuredData(meta, base)).replace(/</g, "\\u003c");
  tags.push(`<script type="application/ld+json" id="site-structured-data">${json}</script>`);
  return tags.join("\n    ");
}

export function injectHead(html: string, head: string): string {
  const start = html.indexOf(START);
  const end = html.indexOf(END);
  if (start < 0 || end < start) throw new Error("index.html is missing the <!--seo:start--> / <!--seo:end--> markers");
  return html.slice(0, start + START.length) + "\n    " + head + "\n    " + html.slice(end);
}

// Which page is this, and does it exist?
export async function resolvePage(pathname: string, search: URLSearchParams): Promise<{ meta: PageMeta; status: number }> {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const searching = Boolean(search.get("q")?.trim());

  if (clean === "/") return { meta: pageMeta("home", "/"), status: 200 };
  if (clean === "/news") return { meta: pageMeta("news", "/news"), status: 200 };
  // Draft pages (shared/site.ts draftPages) do not exist on the live site.
  if (clean === "/games" && !draftPages.includes("games")) return { meta: pageMeta("games", "/games"), status: 200 };
  if (clean === "/lab" && !draftPages.includes("lab")) return { meta: pageMeta("lab", "/lab"), status: 200 };
  if (clean === "/contact") return { meta: pageMeta("contact", "/contact"), status: 200 };
  if (clean === "/articles") return { meta: pageMeta("articles", "/articles"), status: 200 };
  // The admin page is never shown to search engines.
  if (clean === "/admin") return { meta: pageMeta("admin", "/admin", { noindex: true }), status: 200 };
  if (clean === "/projects") {
    return { meta: pageMeta("projects", "/projects", { noindex: !site.projects.length }), status: 200 };
  }
  if (clean === "/research") {
    // A library search is not a page of its own for search engines.
    return { meta: pageMeta("research", "/research", { noindex: searching }), status: 200 };
  }
  let match = /^\/research\/([^/]+)$/.exec(clean);
  if (match) {
    const category = SLUG.test(match[1]) ? await findCategory(match[1]) : null;
    return { meta: categoryMeta(category, category?.report_count ?? 0, searching), status: category ? 200 : 404 };
  }
  match = /^\/articles\/([^/]+)$/.exec(clean);
  if (match) {
    const article = SLUG.test(match[1]) ? await findArticle(match[1]) : null;
    return { meta: articleMeta(article), status: article ? 200 : 404 };
  }
  match = /^\/reports\/([^/]+)$/.exec(clean);
  if (match) {
    const report = SLUG.test(match[1]) ? await findReport(match[1]) : null;
    return { meta: reportMeta(report), status: report ? 200 : 404 };
  }
  return { meta: pageMeta("notFound", clean), status: 404 };
}

// index.html is read once in production (restart after a new client build).
let cachedTemplate: string | null = null;
function template(): string {
  if (cachedTemplate && config.isProduction) return cachedTemplate;
  cachedTemplate = readFileSync(path.join(config.clientDist, "index.html"), "utf8");
  return cachedTemplate;
}

// The catch-all for page requests (after /api and real files).
export async function renderPage(req: Request, res: Response, next: NextFunction): Promise<void> {
  if (req.method !== "GET" && req.method !== "HEAD") return next();
  const url = new URL(req.originalUrl, "http://local.invalid");
  let page: { meta: PageMeta; status: number };
  try {
    page = await resolvePage(url.pathname, url.searchParams);
  } catch (error) {
    // Database unreachable: still send the app (it shows its own message).
    log("warn", "page lookup failed", { path: url.pathname, error: describeError(error) });
    page = { meta: pageMeta("home", url.pathname, { noindex: true }), status: 503 };
  }
  res
    .status(page.status)
    .setHeader("Cache-Control", "no-cache")
    .type("html")
    .send(injectHead(template(), renderHead(page.meta, config.siteUrl)));
}
