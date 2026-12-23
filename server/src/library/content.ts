// ---------------------------------------------------------------------------
// library/content.ts - read and check the library's content files.
//
// The research library is described by plain files, one per report, so it
// grows by adding files rather than editing SQL:
//
//   content/categories.json          the practice areas
//   content/reports/<slug>.json      one file per report
//   client/public/documents/<pdf>    the report's PDF
//
// Every file is checked with Zod. One mistake stops `npm run db:seed` with a
// clear message, and the database is left unchanged.
// ---------------------------------------------------------------------------

import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { SLUG } from "./schemas.js";

const slug = z.string().regex(SLUG, "must be lowercase words joined by hyphens, e.g. network-security");
const assetPath = z
  .string()
  .regex(/^assets\/[A-Za-z0-9/_.-]+\.(?:jpe?g|png|webp)$/, "must be a picture in client/public/assets/")
  .refine((value) => !value.split("/").some((part) => part === "" || part === "." || part === ".."), "must not contain empty, . or .. parts");

export const categoryFile = z.object({
  slug,
  name: z.string().min(1).max(80),
  description: z.string().max(400),
  photo: z.object({
    jpg: assetPath,
    webp: assetPath,
    small: assetPath,
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    smallWidth: z.number().int().positive(),
    alt: z.string().min(1).max(200),
  }),
});

const section = z.union([
  z.string().min(1).max(200), // "2.1 Scope": found in the PDF's bookmarks
  z.object({ title: z.string().min(1).max(200), page: z.number().int().min(1) }), // or a fixed page
]);

export const reportFile = z.object({
  slug,
  title: z.string().min(1).max(250),
  subtitle: z.string().max(400).default(""),
  abstract: z.string().max(4000).default(""),
  author: z.string().min(1).max(120).default("EstenLab"),
  published: z.iso.date("must be a date like 2026-02-18"),
  category: slug,
  type: z.string().regex(/^[\p{L}\p{N} &'().,-]{1,60}$/u, "must be a short document type, e.g. Technical Report"),
  keywords: z.array(z.string().min(1).max(60)).max(20).default([]),
  tools: z.array(z.string().min(1).max(80)).max(20).default([]),
  // The PDF's file name in client/public/documents/, or null while not ready.
  pdf: z.string().regex(/^[A-Za-z0-9._-]+\.pdf$/, "must be a PDF file name like my-report.pdf").nullable(),
  featured: z.boolean().default(false),
  downloadAllowed: z.boolean().default(true),
  status: z.enum(["final", "draft"]).default("final"),
  contents: z.array(section).max(200).default([]),
});

export type CategoryFile = z.infer<typeof categoryFile>;
export type ReportFile = z.infer<typeof reportFile>;

function readJson(file: string): unknown {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    throw new Error(`${file}: not valid JSON (${error instanceof Error ? error.message : String(error)})`, { cause: error });
  }
}

function describe(file: string, error: z.ZodError): string {
  return error.issues.map((issue) => `${file}: ${issue.path.join(".") || "file"} ${issue.message}`).join("\n");
}

// Read and check everything. Throws one message listing every problem.
export function loadContent(contentDir: string): { categories: CategoryFile[]; reports: ReportFile[] } {
  const problems: string[] = [];

  const categoriesPath = path.join(contentDir, "categories.json");
  const parsedCategories = z.array(categoryFile).safeParse(readJson(categoriesPath));
  if (!parsedCategories.success) problems.push(describe("categories.json", parsedCategories.error));
  const categories = parsedCategories.success ? parsedCategories.data : [];

  const reports: ReportFile[] = [];
  const reportsDir = path.join(contentDir, "reports");
  for (const name of readdirSync(reportsDir).filter((file) => file.endsWith(".json")).sort()) {
    const parsed = reportFile.safeParse(readJson(path.join(reportsDir, name)));
    if (!parsed.success) {
      problems.push(describe(`reports/${name}`, parsed.error));
      continue;
    }
    if (`${parsed.data.slug}.json` !== name) problems.push(`reports/${name}: the file must be named ${parsed.data.slug}.json`);
    reports.push(parsed.data);
  }

  // Links between files.
  const categorySlugs = new Set(categories.map((category) => category.slug));
  if (categorySlugs.size !== categories.length) problems.push("categories.json: two categories share a slug");
  for (const report of reports) {
    if (!categorySlugs.has(report.category)) problems.push(`reports/${report.slug}.json: unknown category "${report.category}"`);
  }

  if (problems.length) throw new Error(`The content files have problems:\n${problems.join("\n")}`);
  return { categories, reports };
}
