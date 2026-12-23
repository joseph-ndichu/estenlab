// ---------------------------------------------------------------------------
// library/queries.ts - the SQL for categories and reports.
//
// Every value arrives as $1, $2, ... - never pasted into the SQL text.
// ---------------------------------------------------------------------------

import { query } from "../db.js";

export type CategoryRow = {
  id: number;
  name: string;
  slug: string;
  description: string;
  report_count: number;
  photo_src: string | null;
  photo_webp: string | null;
  photo_small: string | null;
  photo_width: number | null;
  photo_height: number | null;
  photo_small_width: number | null;
  photo_alt: string | null;
};

export type ReportRow = {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  abstract: string;
  author: string;
  published_on: string;
  category_id: number;
  category_name: string;
  category_slug: string;
  document_type: string;
  keywords: string[];
  tools: string[];
  pdf_path: string | null;
  featured: boolean;
  download_allowed: boolean;
  status: "final" | "draft";
};

export type SectionRow = { title: string; page: number | null };


const CATEGORY_COLUMNS = `c.id, c.name, c.slug, c.description, c.photo_src, c.photo_webp, c.photo_small,
  c.photo_width, c.photo_height, c.photo_small_width, c.photo_alt`;

const REPORT_COLUMNS = `r.id, r.slug, r.title, r.subtitle, r.abstract, r.author, r.published_on,
  r.category_id, c.name as category_name, c.slug as category_slug, r.document_type,
  r.keywords, r.tools, r.pdf_path, r.featured, r.download_allowed, r.status`;

// Everything v1's search looked at, as one piece of text.
const SEARCH_TEXT = `concat_ws(' ', r.title, r.subtitle, r.abstract, c.name, r.document_type,
  array_to_string(r.keywords, ' '), array_to_string(r.tools, ' '))`;

// In ILIKE, % and _ are wildcards. A visitor typing them means the literal
// character, so they (and the escape character itself) are escaped.
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (character) => `\\${character}`);
}

export type ReportFilter = { search: string; categorySlug?: string };

// Drafts are only seen on the admin page; the public site never shows them.
const PUBLISHED = "r.status = 'final'";

// The WHERE clause, built from placeholders only ($1, $2...); the values
// travel separately in `values`. Search follows v1's rule: every word must
// appear somewhere, in any field and any order. Only published reports.
export function buildReportFilter(filter: ReportFilter) {
  const values: unknown[] = [];
  const conditions: string[] = [PUBLISHED];
  const add = (sql: (placeholder: string) => string, value: unknown) => {
    values.push(value);
    conditions.push(sql(`$${values.length}`));
  };
  const words = filter.search.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8);
  for (const word of words) add((p) => `${SEARCH_TEXT} ilike ${p} escape '\\'`, `%${escapeLike(word)}%`);
  if (filter.categorySlug) add((p) => `c.slug = ${p}`, filter.categorySlug);
  return { where: `where ${conditions.join(" and ")}`, values };
}

// ---- Categories -------------------------------------------------------------

// Every practice area, with how many published reports it has (0 = none yet).
export function listCategories(): Promise<CategoryRow[]> {
  return query<CategoryRow>(
    `select ${CATEGORY_COLUMNS}, count(r.id)::int as report_count
       from categories c left join reports r on r.category_id = c.id and ${PUBLISHED}
      group by c.id order by c.sort_order, c.name`,
  );
}

export async function findCategory(slug: string): Promise<CategoryRow | null> {
  const rows = await query<CategoryRow>(
    `select ${CATEGORY_COLUMNS},
            (select count(*)::int from reports r where r.category_id = c.id and ${PUBLISHED}) as report_count
       from categories c where c.slug = $1`,
    [slug],
  );
  return rows[0] ?? null;
}

// ---- Reports ----------------------------------------------------------------

// One page of reports, newest first.
export async function searchReports(
  filter: ReportFilter,
  options: { limit: number; offset: number },
): Promise<{ reports: ReportRow[]; total: number }> {
  const { where, values } = buildReportFilter(filter);
  const rows = await query<ReportRow & { total: number }>(
    `select ${REPORT_COLUMNS}, count(*) over ()::int as total
       from reports r join categories c on c.id = r.category_id
       ${where}
      order by r.published_on desc, r.id desc
      limit $${values.length + 1} offset $${values.length + 2}`,
    [...values, options.limit, options.offset],
  );
  let total = rows[0]?.total ?? 0;
  // Past the last page there is no row to carry the total: count separately.
  if (!rows.length && options.offset > 0) {
    const counted = await query<{ total: number }>(
      `select count(*)::int as total from reports r join categories c on c.id = r.category_id ${where}`,
      values,
    );
    total = counted[0]?.total ?? 0;
  }
  return { reports: rows.map(({ total: _total, ...report }) => report), total };
}

export async function findReport(slug: string): Promise<ReportRow | null> {
  const rows = await query<ReportRow>(
    `select ${REPORT_COLUMNS} from reports r join categories c on c.id = r.category_id where r.slug = $1 and ${PUBLISHED}`,
    [slug],
  );
  return rows[0] ?? null;
}

export function listSections(reportId: number): Promise<SectionRow[]> {
  return query<SectionRow>("select title, page from report_sections where report_id = $1 order by position", [reportId]);
}

// v1's "Related documents": same category first, then the same document
// type, then the rest - newest first within each group.
export function listRelated(report: ReportRow, limit = 3): Promise<ReportRow[]> {
  return query<ReportRow>(
    `select ${REPORT_COLUMNS} from reports r join categories c on c.id = r.category_id
      where r.id <> $1 and ${PUBLISHED}
      order by (r.category_id = $2) desc, (r.document_type = $3) desc, r.published_on desc, r.id desc
      limit $4`,
    [report.id, report.category_id, report.document_type, limit],
  );
}

// True when this /documents/ address belongs to a draft (not served yet).
export async function isDraftDocument(pdfPath: string): Promise<boolean> {
  const rows = await query<{ draft: boolean }>(
    "select true as draft from reports where pdf_path = $1 and status = 'draft' limit 1",
    [pdfPath],
  );
  return rows.length > 0;
}

// For the sitemap: only what search engines should see (v1 rules).
export function listIndexableReports(): Promise<Array<{ slug: string; published_on: string }>> {
  return query(
    `select slug, published_on from reports
      where status = 'final' and pdf_path is not null
      order by published_on desc`,
  );
}
