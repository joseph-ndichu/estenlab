// ---------------------------------------------------------------------------
// articles/articles.ts - the published articles, read from the database.
//
// Articles are added on the admin page: an uploaded Markdown file and its
// pictures (articles/adminRoutes.ts). The website reads them here with its
// read-only database account. Drafts are never shown. The Markdown text is
// turned into safe HTML (articles/markdown.ts) when an article is opened.
// ---------------------------------------------------------------------------

import { query } from "../db.js";
import { renderMarkdown } from "./markdown.js";

export type ArticleSummary = {
  slug: string;
  title: string;
  summary: string;
  date: string; // YYYY-MM-DD
  type: "tip" | "long";
  tags: string[];
  minutes: number; // reading time
};
export type Article = ArticleSummary & { html: string };

type Row = { slug: string; title: string; summary: string; body: string; published_on: string; type: "tip" | "long"; tags: string[] };

// About 200 words a minute; at least one minute.
export function readingMinutes(markdown: string): number {
  return Math.max(1, Math.round(markdown.split(/\s+/).filter(Boolean).length / 200));
}

function summaryOf(row: Row): ArticleSummary {
  return {
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    date: row.published_on,
    type: row.type,
    tags: row.tags,
    minutes: readingMinutes(row.body),
  };
}

const COLUMNS = "slug, title, summary, body, published_on, type, tags";

// Every published article, newest first.
export async function listArticles(): Promise<ArticleSummary[]> {
  const rows = await query<Row>(`select ${COLUMNS} from articles where status = 'final' order by published_on desc, id desc`);
  return rows.map(summaryOf);
}

// One published article with its text as safe HTML, or null.
export async function findArticle(slug: string): Promise<Article | null> {
  const [row] = await query<Row>(`select ${COLUMNS} from articles where slug = $1 and status = 'final'`, [slug]);
  return row ? { ...summaryOf(row), html: renderMarkdown(row.body) } : null;
}
