// ---------------------------------------------------------------------------
// app.ts - builds the Express application.
//
// Read top to bottom to see exactly what every request passes through:
//   security headers -> request log -> v1 redirects -> admin API ->
//   uploaded PDFs (drafts hidden) -> public API -> SEO files ->
//   the built website (production) -> safe error handler
// ---------------------------------------------------------------------------

import { existsSync } from "node:fs";
import path from "node:path";
import express from "express";
import { adminRouter } from "./admin/routes.js";
import { articlesRouter } from "./articles/routes.js";
import { draftPages } from "../../shared/site.js";
import { config } from "./config.js";
import { appPool } from "./db.js";
import { apiNotFound, errorHandler } from "./http/errors.js";
import { rateLimit, requestLog } from "./http/middleware.js";
import { applySecurityHeaders, cors, readOnly } from "./http/security.js";
import { labRouter } from "./lab/routes.js";
import { isDraftDocument } from "./library/queries.js";
import { libraryRouter } from "./library/routes.js";
import { newsRouter } from "./news/routes.js";
import { seoFilesRouter } from "./seo/files.js";
import { legacyRedirect } from "./seo/legacy.js";
import { renderPage } from "./seo/render.js";

// How long browsers may keep each kind of file.
function staticCache(res: express.Response, filePath: string): void {
  const relative = path.relative(config.clientDist, filePath).replace(/\\/g, "/");
  if (relative === "index.html") res.setHeader("Cache-Control", "no-cache");
  // Vite's build files have a content hash in their names: cache for a year.
  else if (relative.startsWith("static/")) res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  else res.setHeader("Cache-Control", "public, max-age=604800"); // photos, PDFs, pdf.js data: a week
}

export function createApp(): express.Express {
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", config.trustProxy);
  // Ignore query strings like ?a[b]=c: only plain values reach validation.
  app.set("query parser", "simple");

  app.use(applySecurityHeaders);
  app.use(requestLog);

  // The admin page and its API are never listed by search engines.
  app.use(["/admin", "/api/admin"], (_req, res, next) => {
    res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
    next();
  });

  // v1 addresses -> permanent redirect to their new address.
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    const url = new URL(req.originalUrl, "http://local.invalid");
    const target = legacyRedirect(url.pathname, url.searchParams);
    if (target) return res.redirect(301, target);
    next();
  });

  // ---- The admin page's API (only when its database account is set) ---------
  // Mounted before the public API, which accepts reads only.
  if (config.adminDatabaseUrl) app.use("/api/admin", adminRouter);

  // ---- Uploaded report PDFs ---------------------------------------------------
  // Served from the documents folder. Pending uploads live elsewhere and are
  // never served. In development, any PDFs in client/public/documents are
  // served here too (Vite forwards /documents to this server).
  const pdfHeaders = (res: express.Response) => {
    res.setHeader("Cache-Control", "public, max-age=604800");
    res.setHeader("Content-Disposition", "inline");
  };
  const pdfOptions = { index: false, redirect: false, dotfiles: "ignore" as const, setHeaders: pdfHeaders };
  // A draft's PDF stays hidden until the report is published.
  app.use("/documents", async (req, res, next) => {
    let pdfPath: string;
    try {
      pdfPath = `/documents${decodeURIComponent(req.path)}`;
    } catch {
      return void res.status(400).end(); // a broken %-escape
    }
    try {
      if (await isDraftDocument(pdfPath)) return void res.status(404).end();
      next();
    } catch (error) {
      next(error);
    }
  });
  app.use("/documents", express.static(config.documentsDir, pdfOptions));
  if (!config.serveClient) app.use("/documents", express.static(path.resolve("../client/public/documents"), pdfOptions));

  // ---- Article pictures (saved by the admin page, articles/images.ts) --------
  // Random names that never change, so they can be cached for a year.
  app.use(
    "/article-images",
    express.static(config.articleImageDir, {
      index: false,
      redirect: false,
      dotfiles: "ignore",
      setHeaders: (res) => res.setHeader("Cache-Control", "public, max-age=31536000, immutable"),
    }),
  );

  // ---- The API (read only) --------------------------------------------------
  const api = express.Router();
  api.use(cors);
  api.use(readOnly);
  api.use(rateLimit(120)); // 120 requests a minute per caller, all endpoints
  api.use((_req, res, next) => {
    res.setHeader("Cache-Control", "no-store"); // routes may override
    next();
  });

  // Liveness: the process is up.
  api.get("/health", (_req, res) => {
    res.json({ ok: true });
  });
  // Readiness: the database answers.
  api.get("/health/ready", async (_req, res) => {
    try {
      await appPool.query("select 1");
      res.json({ ok: true, database: "up" });
    } catch {
      res.status(503).json({ ok: false, database: "down" });
    }
  });

  // The Contact page's details (from server/.env; null = not set).
  api.get("/contact", (_req, res) => {
    res.setHeader("Cache-Control", "public, max-age=300");
    res.json(config.contact);
  });

  api.use(libraryRouter);
  api.use(articlesRouter); // read from content/articles/*.md, no database
  api.use(newsRouter);
  // The Security Lab: stores nothing, needs no database. While it is a draft
  // page (shared/site.ts draftPages) its API is off on the live site.
  if (!config.isProduction || !draftPages.includes("lab")) api.use(labRouter);
  api.use(apiNotFound);
  app.use("/api", api);

  app.use(seoFilesRouter);

  // ---- The built website (production / `npm start`) -------------------------
  if (config.serveClient) {
    if (!existsSync(path.join(config.clientDist, "index.html"))) {
      throw new Error(`The website is not built: ${config.clientDist}/index.html is missing. Run \`npm run build\`.`);
    }
    app.use(
      express.static(config.clientDist, { index: false, redirect: false, dotfiles: "ignore", setHeaders: staticCache }),
    );
    // A missing file is a plain 404, never the app page.
    app.use(/^\/(?:static|assets|documents|pdfjs)\//, (_req, res) => {
      res.status(404).type("text/plain").send("Not found\n");
    });
    app.use(renderPage);
  }

  app.use(errorHandler);
  return app;
}
