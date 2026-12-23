// ---------------------------------------------------------------------------
// components/Library.tsx - v1's research pieces, with v1's exact markup.
//
//   CategoryCard     a Research category card, with its photo
//   DocItem          one document, as a small card (the whole card is the link)
//   DocGrid          the grid that holds the document cards
//   EmptyState       a calm "nothing here" message
//   PageIntro        the kicker, heading and lede at the top of a page
// ---------------------------------------------------------------------------

import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { assetPath, formatDate, paths } from "../lib/format";
import type { Category, Report } from "../lib/types";
import { CategoryArt } from "./CategoryArt";

// "3 documents", "1 document", or "No reports yet".
export function reportCount(count: number): string {
  return count === 0 ? "No reports yet" : `${count} ${count === 1 ? "document" : "documents"}`;
}

// The category's own photo, or its drawing when it has no usable photo.
// WebP in up to three sizes (small 320 px, medium 640 px, full), so each
// screen downloads only what it needs; JPEG for very old browsers.
function CategoryPhoto({ category }: { category: Category }) {
  const jpg = assetPath(category.photo_src);
  if (!jpg) return <CategoryArt slug={category.slug} />;
  const small = assetPath(category.photo_small);
  const webp = assetPath(category.photo_webp);
  const fullWidth = category.photo_width ?? 960;
  // The medium copy (made by `npm run assets:optimise`) is only worth
  // offering when the full photo is wider than it.
  const medium = webp && fullWidth > 640 ? webp.replace(/\.webp$/, "-medium.webp") : "";
  const sources = [
    small && `${small} ${category.photo_small_width ?? 320}w`,
    medium && `${medium} 640w`,
    webp && `${webp} ${fullWidth}w`,
  ].filter(Boolean);
  return (
    <picture>
      {sources.length > 0 && <source type="image/webp" srcSet={sources.join(", ")} sizes="(max-width: 600px) 50vw, (max-width: 1000px) 33vw, 280px" />}
      <img
        src={jpg}
        alt={category.photo_alt ?? ""}
        width={category.photo_width ?? 960}
        height={category.photo_height ?? 640}
        loading="lazy"
        decoding="async"
      />
    </picture>
  );
}

export function CategoryCard({ category, index }: { category: Category; index: number }) {
  const titleId = `category-card-${index}`;
  return (
    <Link
      className={`cat-card${category.report_count ? "" : " cat-card--empty"}`}
      to={paths.category(category.slug)}
      aria-labelledby={titleId}
    >
      <span className="cat-card__photo">
        <CategoryPhoto category={category} />
      </span>
      <div className="cat-card__body">
        <p className="cat-card__top">{reportCount(category.report_count)}</p>
        <h3 className="cat-card__title" id={titleId}>
          {category.name}
        </h3>
        <p className="cat-card__desc">{category.description}</p>
        <span className="cat-card__go">Open category →</span>
      </div>
    </Link>
  );
}

// One document as a small card (shown in a DocGrid). The whole card opens the
// report; the title is plain text. Type and date, its category, the title and
// three lines of abstract.
export function DocItem({ report, showCategory = true }: { report: Report; showCategory?: boolean }) {
  const titleId = `doc-${report.id}`;
  return (
    <Link className="doc-card" to={paths.report(report.slug)} aria-labelledby={titleId}>
      <p className="doc-card__meta">
        <span className="chip">{report.document_type}</span>
        <time dateTime={report.published_on}>{formatDate(report.published_on)}</time>
        {showCategory && <span className="doc-card__category">{report.category_name}</span>}
      </p>
      <h3 className="doc-card__title" id={titleId}>
        {report.title}
      </h3>
      {report.abstract && <p className="doc-card__abstract">{report.abstract}</p>}
      <span aria-hidden="true" className="doc-card__go">
        Read report →
      </span>
    </Link>
  );
}

// The grid that holds the document cards.
export function DocGrid({ children }: { children: ReactNode }) {
  return <div className="doc-grid">{children}</div>;
}

export function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <p>{message}</p>
      {action}
    </div>
  );
}

export function PageIntro({ kicker, title, lede }: { kicker: string; title: string; lede: string }) {
  return (
    <header className="page-intro">
      <p className="page-intro__kicker">{kicker}</p>
      <h1>{title}</h1>
      <p className="page-intro__lede">{lede}</p>
    </header>
  );
}
