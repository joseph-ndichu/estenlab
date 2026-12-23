// ---------------------------------------------------------------------------
// shared/seo.ts - what each page tells search engines and link previews.
//
// A port of v1's js/seo.js. The server uses it to write the <head> of the
// first page a visitor opens; the browser uses it again after in-app
// navigation. The rules are v1's:
//
//   * an unknown page, a missing record, a category search and an empty
//     category are `noindex`
//   * a report is `noindex` while it is a draft or has no PDF
//   * no tracking, no keyword stuffing, no third-party scripts
// ---------------------------------------------------------------------------

import { site, type PageKey } from "./site.js";

export type MetaCategory = { name: string; slug: string; description: string };

export type MetaReport = {
  slug: string;
  title: string;
  abstract: string;
  author: string;
  published_on: string; // YYYY-MM-DD
  category_name: string;
  document_type: string;
  keywords: string[];
  pdf_path: string | null;
  status: string;
};

export type PageMeta = {
  path: string; // the page's own address, e.g. "/research/network-security"
  title: string;
  description: string;
  type: string; // schema.org page type
  noindex: boolean;
  robots: string;
  report?: MetaReport | null;
};

// Cut text at a word boundary, as v1 did (158 characters for descriptions).
export function shorten(value: string, limit = 158): string {
  const text = String(value || "").replace(/\s+/g, " ").trim();
  if (text.length <= limit) return text;
  const trimmed = text.slice(0, limit - 1);
  const space = trimmed.lastIndexOf(" ");
  return trimmed.slice(0, space > limit * 0.7 ? space : trimmed.length) + "…";
}

function titled(value: string): string {
  return `${site.name} | ${shorten(value, 45)}`;
}

function finish(meta: Omit<PageMeta, "robots">): PageMeta {
  return {
    ...meta,
    description: shorten(meta.description),
    robots: `${meta.noindex ? "noindex" : "index"}, follow, max-image-preview:large`,
  };
}

// A fixed page: Home, Research, News, Games, Lab, Projects, Contact or 404.
export function pageMeta(page: PageKey, path: string, options: { noindex?: boolean } = {}): PageMeta {
  const defaults = site.pages[page];
  return finish({
    path,
    title: defaults.title,
    description: defaults.description,
    type: defaults.type,
    noindex: page === "notFound" || Boolean(options.noindex),
  });
}


export function categoryMeta(category: MetaCategory | null, reportCount: number, searching = false): PageMeta {
  return finish({
    path: category ? `/research/${category.slug}` : "/research",
    title: category ? titled(`${category.name} Research`) : titled("Category not found"),
    description: category
      ? `${category.description} Explore related documents in the ${site.name} research library.`
      : "Choose an available practice area from the cybersecurity research library.",
    type: searching ? "SearchResultsPage" : "CollectionPage",
    noindex: !category || reportCount === 0 || searching,
  });
}

export type MetaArticle = { slug: string; title: string; summary: string; date: string };

export function articleMeta(article: MetaArticle | null): PageMeta {
  return finish({
    path: article ? `/articles/${article.slug}` : "/articles",
    title: article ? titled(article.title) : titled("Article not found"),
    description: article ? article.summary : "The requested article is unavailable. Browse our other articles.",
    type: article ? "Article" : "WebPage",
    noindex: !article,
  });
}

export function reportIsIndexable(report: Pick<MetaReport, "pdf_path" | "status">): boolean {
  return Boolean(report.pdf_path) && report.status !== "draft";
}

export function reportMeta(report: MetaReport | null): PageMeta {
  return finish({
    path: report ? `/reports/${report.slug}` : "/research",
    // v1 titled a report by the part before the colon.
    title: report ? titled(report.title.split(":")[0]) : titled("Document not found"),
    description: report
      ? report.abstract
      : "The requested document is unavailable. Browse the research library for available reports.",
    type: "WebPage",
    noindex: !report || !reportIsIndexable(report),
    report,
  });
}

// schema.org JSON-LD. `base` is the public address with a trailing slash, or
// "" when SITE_URL is not configured - then no URLs are written at all.
export function structuredData(meta: PageMeta, base: string) {
  const absolute = (path: string) => (base ? new URL(path.replace(/^\//, ""), base).href : undefined);

  const organisation: Record<string, unknown> = {
    "@type": "Organization",
    name: site.name,
    description: site.description,
    url: absolute("/"),
  };
  if (base) {
    organisation["@id"] = `${base}#organization`;
    organisation.logo = { "@type": "ImageObject", url: absolute("/assets/logo.svg"), width: 256, height: 256 };
  }

  const publisher = base ? { "@id": organisation["@id"] } : { "@type": "Organization", name: site.name };
  const website: Record<string, unknown> = {
    "@type": "WebSite",
    name: `${site.name} | ${site.tagline}`,
    url: absolute("/"),
    inLanguage: "en",
    publisher,
  };
  if (base) website["@id"] = `${base}#website`;

  const page: Record<string, unknown> = {
    "@type": meta.type,
    name: meta.title,
    description: meta.description,
    url: absolute(meta.path),
    inLanguage: "en",
    isPartOf: base ? { "@id": website["@id"] } : { "@type": "WebSite", name: website.name },
    publisher,
  };
  if (base) page["@id"] = `${absolute(meta.path)}#webpage`;

  if (meta.report) {
    const report = meta.report;
    const work: Record<string, unknown> = {
      "@type": "CreativeWork",
      name: report.title,
      description: report.abstract,
      author: { "@type": "Organization", name: report.author || site.name },
      inLanguage: "en",
      genre: report.document_type,
      about: { "@type": "Thing", name: report.category_name },
      keywords: report.keywords,
    };
    if (/^\d{4}-\d{2}-\d{2}$/.test(report.published_on)) work.datePublished = report.published_on;
    if (base && report.pdf_path) {
      work.encoding = { "@type": "MediaObject", contentUrl: absolute(report.pdf_path), encodingFormat: "application/pdf" };
    }
    page.mainEntity = work;
  }

  return { "@context": "https://schema.org", "@graph": [organisation, website, page] };
}
