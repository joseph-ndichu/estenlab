// ---------------------------------------------------------------------------
// pages/ArticlePage.tsx - one article (/articles/<slug>), made for reading.
//
// A narrow column: the kind ("Quick tip" or "Long read"), the title, the
// date and reading time, the summary, then the text. The text arrives as
// HTML made by the server's own safe Markdown converter
// (server/src/articles/markdown.ts), which escapes everything and allows
// only a few plain tags and https links, so it is safe to show as is.
// ---------------------------------------------------------------------------

import { Link, useParams } from "react-router-dom";
import { articleMeta } from "../../../shared/seo";
import { EmptyState } from "../components/Library";
import { api } from "../lib/api";
import { formatDate } from "../lib/format";
import { useApi } from "../lib/useApi";
import { useMeta } from "../lib/useMeta";
import { KIND_LABEL } from "./ArticlesPage";

export function ArticlePage() {
  const { slug = "" } = useParams();
  const loaded = useApi((signal) => api.article(slug, signal), [slug]);
  const article = loaded.data?.article ?? null;
  useMeta(articleMeta(article ?? (loaded.loading ? { slug, title: "Article", summary: "", date: "" } : null)));

  if (loaded.loading && !article) {
    return (
      <div className="wrap">
        <p className="empty">Opening the article…</p>
      </div>
    );
  }
  if (!article) {
    return (
      <div className="wrap">
        <EmptyState
          message={loaded.status === 404 ? "This article was not found." : (loaded.error ?? "This article could not be loaded.")}
          action={
            <Link className="btn btn--small" to="/articles">
              See all articles
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="wrap">
      <article className="article">
        <header className="article__head">
          <p className="article__kicker">
            <Link to={article.type === "tip" ? "/articles?type=tip" : "/articles?type=long"}>{KIND_LABEL[article.type]}</Link>
          </p>
          <h1 className="article__title">{article.title}</h1>
          <p className="article__meta">
            <time dateTime={article.date}>{formatDate(article.date)}</time>
            <span aria-hidden="true">·</span>
            <span>{article.minutes} min read</span>
          </p>
          <p className="article__summary">{article.summary}</p>
        </header>
        {/* Safe HTML from the server's own Markdown converter (see above). */}
        <div className="article__body" dangerouslySetInnerHTML={{ __html: article.html }} />
        <footer className="article__foot">
          {article.tags.length > 0 && (
            <ul aria-label="Tags" className="kw-list">
              {article.tags.map((tag) => (
                <li key={tag}>{tag}</li>
              ))}
            </ul>
          )}
          <Link className="btn btn--small" to="/articles">
            ← All articles
          </Link>
        </footer>
      </article>
    </div>
  );
}
