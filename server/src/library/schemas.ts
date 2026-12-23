// ---------------------------------------------------------------------------
// library/schemas.ts - what a valid request looks like (Zod).
//
// These are the only doors through which visitor input reaches the database.
// Anything that does not fit is refused with a 400 before a query is built.
// ---------------------------------------------------------------------------

import { z } from "zod";
import { libraryRules } from "../../../shared/site.js";

// lowercase letters, numbers and single hyphens: no slashes, dots or quotes.
// eslint-disable-next-line security/detect-unsafe-regex -- linear: each repeat must start with "-", so only one way to match
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const slugParams = z.object({
  slug: z.string().max(120, "is too long").regex(SLUG, "is not a valid address"),
});

// A category's documents, newest first, one page at a time, optionally
// narrowed by a search.
export const reportSearch = z.object({
  // Short on purpose: a 500-character "search" is usually probing.
  q: z.string().trim().max(100, "must be 100 characters or fewer").default(""),
  category: z.string().max(120).regex(SLUG, "is not a valid category").optional(),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(libraryRules.pageSize),
});

export type ReportSearch = z.infer<typeof reportSearch>;
