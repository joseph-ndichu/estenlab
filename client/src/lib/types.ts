// ---------------------------------------------------------------------------
// lib/types.ts - the shapes of the data the API sends.
// (Types only; the real checks happen on the server with Zod.)
// ---------------------------------------------------------------------------

export type Category = {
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

export type Report = {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  abstract: string;
  author: string;
  published_on: string; // YYYY-MM-DD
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

// One entry of a report's contents; `page` empty = find it in the PDF bookmarks.
export type ReportSection = { title: string; page: number | null };

// One page of a category's reports (newest first).
export type SearchResult = { total: number; page: number; pageSize: number; pages: number; reports: Report[] };

export type LibraryQuery = { category?: string; q?: string; page?: number };

export type ReportDetail = { report: Report; sections: ReportSection[]; related: Report[] };



// One headline, as /api/news sends it.
export type Story = {
  id: string; // 32-character fingerprint
  title: string;
  url: string;
  source: string;
  desk: "cyber" | "tech";
  region: "global" | "Kenya";
  publishedAt: string;
  image: string | null; // our verified copy, or null
};

// The Contact page's details (null = not set on the server).
// An article (from content/articles/*.md); `html` only on the article page.
export type ArticleSummary = {
  slug: string;
  title: string;
  summary: string;
  date: string; // YYYY-MM-DD
  type: "tip" | "long";
  tags: string[];
  minutes: number;
};
export type Article = ArticleSummary & { html: string };

export type Contact = { email: string | null; whatsapp: string | null; github: string | null; fiverr: string | null };

export type NewsPool = { checkedAt: string | null; items: Story[] };
