// ---------------------------------------------------------------------------
// seo/files.ts - robots.txt and sitemap.xml, built from the database.
//
// Always current: publish a report and it is in the sitemap on the next
// request. v1's rules: no sitemap without a real SITE_URL, only indexable
// pages (no drafts, empty categories or search pages), and nothing
// is offered to search engines while PUBLIC_INDEXING is off.
// ---------------------------------------------------------------------------

import { Router } from "express";
import { draftPages, site } from "../../../shared/site.js";
import { config } from "../config.js";
import { listArticles } from "../articles/articles.js";
import { listCategories, listIndexableReports } from "../library/queries.js";
import { escapeHtml } from "./render.js";

export const seoFilesRouter = Router();

const sitemapReady = () => Boolean(config.siteUrl) && config.publicIndexing;

seoFilesRouter.get("/robots.txt", (_req, res) => {
  const lines = config.publicIndexing
    // /admin is NOT listed here: robots.txt is public, and naming the admin
    // page would point snoopers at it. It is kept out of search engines by
    // its "noindex" header instead (app.ts).
    ? ["User-agent: *", "Allow: /", "Disallow: /api/"]
    : ["User-agent: *", "Disallow: /"]; // not launched yet
  if (sitemapReady()) lines.push("", `Sitemap: ${new URL("sitemap.xml", config.siteUrl).href}`);
  res.type("text/plain").setHeader("Cache-Control", "public, max-age=3600").send(lines.join("\n") + "\n");
});

seoFilesRouter.get("/sitemap.xml", async (_req, res) => {
  if (!sitemapReady()) {
    res.status(404).type("text/plain").send("Not found\n");
    return;
  }
  const [categories, reports, articles] = await Promise.all([listCategories(), listIndexableReports(), listArticles()]);
  const entries: Array<{ path: string; lastmod?: string }> = [
    { path: "/" },
    { path: "/research" },
    { path: "/news" },
    // Draft pages (shared/site.ts draftPages) stay out until published.
    ...["games", "lab"].filter((key) => !draftPages.includes(key)).map((key) => ({ path: `/${key}` })),
    { path: "/contact" },
    { path: "/articles" },
    ...articles.map((article) => ({ path: `/articles/${article.slug}`, lastmod: article.date })),
    ...(site.projects.length ? [{ path: "/projects" }] : []),
    // Empty categories are "noindex", so they stay out of the sitemap.
    ...categories.filter((category) => category.report_count > 0).map((category) => ({ path: `/research/${category.slug}` })),
    ...reports.map((report) => ({ path: `/reports/${report.slug}`, lastmod: report.published_on })),
  ];
  const body = entries
    .map((entry) => {
      const loc = escapeHtml(new URL(entry.path.replace(/^\//, ""), config.siteUrl).href);
      return `  <url><loc>${loc}</loc>${entry.lastmod ? `<lastmod>${entry.lastmod}</lastmod>` : ""}</url>`;
    })
    .join("\n");
  res
    .type("application/xml")
    .setHeader("Cache-Control", "public, max-age=3600")
    .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`);
});
