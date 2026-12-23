// ---------------------------------------------------------------------------
// pages/ArticlesPage.tsx - every article (/articles), newest first.
//
// Small cards, like the research documents: a "Quick tip" or "Long read"
// badge, the date and reading time, the title and summary. The whole card
// opens the article. Tabs filter by kind (All, Quick tips, Long reads); the
// chosen tab is in the address (?type=tip) so it can be shared.
//
// The articles are Markdown files in content/articles/ (see its README).
// ---------------------------------------------------------------------------

import { Link, useSearchParams } from "react-router-dom";
import { pageMeta } from "../../../shared/seo";
import { EmptyState, PageIntro } from "../components/Library";
import { api } from "../lib/api";
import { formatDate, paths } from "../lib/format";
import type { ArticleSummary } from "../lib/types";
import { useApi } from "../lib/useApi";
import { useMeta } from "../lib/useMeta";

const meta = pageMeta("articles", "/articles");

const TABS = [
  { id: "all", label: "All" },
  { id: "tip", label: "Quick tips" },
  { id: "long", label: "Long reads" },
] as const;

export const KIND_LABEL: Record<ArticleSummary["type"], string> = { tip: "Quick tip", long: "Long read" };

function ArticleCard({ article }: { article: ArticleSummary }) {
  const titleId = `article-${article.slug}`;
  return (
    <Link aria-labelledby={titleId} className="article-card" to={paths.article(article.slug)}>
      <p className="article-card__meta">
        <span className={`article-badge is-${article.type}`}>{KIND_LABEL[article.type]}</span>
        <time dateTime={article.date}>{formatDate(article.date)}</time>
        <span>{article.minutes} min read</span>
      </p>
      <h2 className="article-card__title" id={titleId}>
        {article.title}
      </h2>
      <p className="article-card__summary">{article.summary}</p>
      <span aria-hidden="true" className="article-card__go">
        Read →
      </span>
    </Link>
  );
}

export function ArticlesPage() {
  useMeta(meta);
  const [params, setParams] = useSearchParams();
  const type = TABS.some((tab) => tab.id === params.get("type")) ? (params.get("type") as (typeof TABS)[number]["id"]) : "all";
  const loaded = useApi((signal) => api.articles(signal), []);
  const all = loaded.data?.articles ?? [];
  const shown = type === "all" ? all : all.filter((article) => article.type === type);

  return (
    <div className="wrap">
      <PageIntro
        kicker="Articles"
        title="Stay safe online"
        lede="Quick security tips you can use today, and longer reads that explain how attacks work."
      />

      <div aria-label="Show" className="article-tabs" role="group">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            aria-pressed={type === tab.id}
            className="article-tab"
            type="button"
            onClick={() => setParams(tab.id === "all" ? {} : { type: tab.id }, { replace: true })}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loaded.error && <EmptyState message={loaded.error} />}
      {loaded.loading && !loaded.data && <p className="empty">Loading articles…</p>}
      {loaded.data && !shown.length && (
        <EmptyState message={all.length ? "No articles of this kind yet." : "Our first articles are on their way."} />
      )}
      {shown.length > 0 && (
        <div className="article-grid">
          {shown.map((article) => (
            <ArticleCard key={article.slug} article={article} />
          ))}
        </div>
      )}
    </div>
  );
}
