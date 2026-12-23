// ---------------------------------------------------------------------------
// articles/routes.ts - the public articles API (read only).
//
//   GET /api/articles          every published article, newest first
//   GET /api/articles/:slug    one article, with its text as safe HTML
// ---------------------------------------------------------------------------

import { Router } from "express";
import { HttpError } from "../http/errors.js";
import { SLUG } from "../library/schemas.js";
import { findArticle, listArticles } from "./articles.js";

export const articlesRouter = Router();

articlesRouter.get("/articles", async (_req, res) => {
  res.setHeader("Cache-Control", "no-cache");
  res.json({ articles: await listArticles() });
});

articlesRouter.get("/articles/:slug", async (req, res) => {
  const slug = String(req.params.slug);
  const article = SLUG.test(slug) && slug.length <= 120 ? await findArticle(slug) : null;
  if (!article) throw new HttpError(404, "This article was not found.", "not_found");
  res.setHeader("Cache-Control", "no-cache");
  res.json({ article });
});
