// ---------------------------------------------------------------------------
// library/routes.ts - the read-only library API.
//
//   GET /api/categories                  every practice area, with counts
//   GET /api/categories/:slug            one practice area
//   GET /api/reports?category=&q=&page=  one page of reports, newest first
//                                        (a category's list and its search)
//   GET /api/reports/:slug               one report + contents + related
// ---------------------------------------------------------------------------

import { Router } from "express";
import { HttpError } from "../http/errors.js";
import { rateLimit, revalidate, validate } from "../http/middleware.js";
import {
  findCategory,
  findReport,
  listCategories,
  listRelated,
  listSections,
  searchReports,
} from "./queries.js";
import { reportSearch, slugParams, type ReportSearch } from "./schemas.js";

export const libraryRouter = Router();

// Search is what a scraper would hammer: 60 searches a minute per caller
// (search-as-you-type sends one request per pause in typing).
const searchLimit = rateLimit(60);

libraryRouter.get("/categories", revalidate, async (_req, res) => {
  res.json({ categories: await listCategories() });
});

libraryRouter.get("/categories/:slug", validate("params", slugParams), revalidate, async (_req, res) => {
  const category = await findCategory(res.locals.input.slug);
  if (!category) throw new HttpError(404, "Category not found", "category_not_found");
  res.json({ category });
});

libraryRouter.get("/reports", searchLimit, validate("query", reportSearch), revalidate, async (_req, res) => {
  const input = res.locals.input as ReportSearch;
  res.locals.searchLength = input.q.length; // logged instead of the words
  const { reports, total } = await searchReports(
    { search: input.q, categorySlug: input.category },
    { limit: input.limit, offset: (input.page - 1) * input.limit },
  );
  res.json({ total, page: input.page, pageSize: input.limit, pages: Math.max(1, Math.ceil(total / input.limit)), reports });
});

libraryRouter.get("/reports/:slug", validate("params", slugParams), revalidate, async (_req, res) => {
  const report = await findReport(res.locals.input.slug);
  if (!report) throw new HttpError(404, "Report not found", "report_not_found");
  const [sections, related] = await Promise.all([listSections(report.id), listRelated(report)]);
  res.json({ report, sections, related });
});
