// ---------------------------------------------------------------------------
// pages/CategoryPage.tsx - one practice area and its documents.
//
//   * the heading and description, with a small search icon in the
//     top-right corner; it opens a search box for this category only
//   * the documents, newest first, 20 per page
// The search and the page number live in the address (?q=&page=), so Back
// and shared links keep them. No breadcrumbs or Back buttons (v1 choice).
// ---------------------------------------------------------------------------

import { Link, useParams, useSearchParams } from "react-router-dom";
import { categoryMeta } from "../../../shared/seo";
import { DocGrid, DocItem, EmptyState } from "../components/Library";
import { Pager } from "../components/Pager";
import { SearchToggle } from "../components/SearchToggle";
import { api } from "../lib/api";
import { useApi } from "../lib/useApi";
import { useMeta } from "../lib/useMeta";

export function CategoryPage() {
  const { slug = "" } = useParams();
  const [params, setParams] = useSearchParams();
  const q = (params.get("q") ?? "").slice(0, 100);
  const page = Math.max(1, Number(params.get("page")) || 1);

  const loaded = useApi((signal) => api.category(slug, signal), [slug]);
  const category = loaded.data?.category ?? null;
  const docs = useApi(
    (signal) => api.searchReports({ category: slug, q: q || undefined, page }, signal),
    [slug, q, page],
  );

  useMeta(loaded.loading ? null : categoryMeta(category, category?.report_count ?? 0, Boolean(q)));

  // Change the search or the page in the address (a new search starts at page 1).
  function update(next: { q?: string; page?: number }) {
    const out = new URLSearchParams();
    const text = next.q ?? q;
    if (text) out.set("q", text);
    if ((next.page ?? 1) > 1) out.set("page", String(next.page));
    setParams(out, { replace: true });
  }

  if (loaded.loading && !category) {
    return (
      <div className="wrap">
        <p className="empty">Loading…</p>
      </div>
    );
  }

  if (!category) {
    return (
      <div className="wrap">
        <header className="page-intro">
          <p className="page-intro__kicker">Category</p>
          <h1>Category not found</h1>
          <p className="page-intro__lede">
            {loaded.status === 404 ? "This practice area is not in the library." : loaded.error}
          </p>
        </header>
        <EmptyState
          message="Choose a practice area from the research library."
          action={
            <Link className="btn btn--small" to="/research">
              Browse the research library
            </Link>
          }
        />
      </div>
    );
  }

  const data = docs.data;
  return (
    <div className="wrap" key={category.slug}>
      <header className="page-intro category-head">
        <div>
          <p className="page-intro__kicker">Category</p>
          <h1 data-cat-name="">{category.name}</h1>
          <p className="page-intro__lede" data-cat-desc="">
            {category.description}
          </p>
        </div>
        <SearchToggle value={q} label={`Search ${category.name}`} placeholder="Search this category…" onSearch={(text) => update({ q: text })} />
      </header>

      <section aria-label={`${category.name} documents`} className="category-docs">
        {docs.error && <EmptyState message={docs.error} />}
        {data && data.reports.length > 0 && (
          <DocGrid>
            {data.reports.map((report) => (
              <DocItem key={report.id} report={report} showCategory={false} />
            ))}
          </DocGrid>
        )}
        {data && !data.reports.length && (
          <EmptyState
            message={q ? `No documents match “${q}”.` : "No reports have been published in this category yet."}
          />
        )}
        {data && (
          <Pager
            page={data.page}
            pages={data.pages}
            onPage={(next) => {
              update({ page: next });
              window.scrollTo({ top: 0 });
            }}
          />
        )}
      </section>
    </div>
  );
}
