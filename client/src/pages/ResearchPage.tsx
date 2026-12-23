// ---------------------------------------------------------------------------
// pages/ResearchPage.tsx - the research library: every category as a small
// card with its own illustration. Empty categories say "No reports yet".
//
// The search icon in the corner searches the WHOLE library (every category);
// each category's page has its own search for that category only. The search
// and its page number live in the address (?q=&page=), so Back and shared
// links keep them.
// ---------------------------------------------------------------------------

import { useSearchParams } from "react-router-dom";
import { pageMeta } from "../../../shared/seo";
import { CategoryCard, DocGrid, DocItem, EmptyState } from "../components/Library";
import { Pager } from "../components/Pager";
import { SearchToggle } from "../components/SearchToggle";
import { api } from "../lib/api";
import type { SearchResult } from "../lib/types";
import { useApi } from "../lib/useApi";
import { useCategoryState } from "../lib/useCategories";
import { useMeta } from "../lib/useMeta";

export function ResearchPage() {
  const [params, setParams] = useSearchParams();
  const q = (params.get("q") ?? "").slice(0, 100);
  const page = Math.max(1, Number(params.get("page")) || 1);
  useMeta(pageMeta("research", "/research", { noindex: Boolean(q) }));
  const categories = useCategoryState();

  // Nothing is requested until the visitor searches.
  const found = useApi<SearchResult | null>(
    (signal) => (q ? api.searchReports({ q, page }, signal) : Promise.resolve(null)),
    [q, page],
  );

  function update(next: { q?: string; page?: number }) {
    const out = new URLSearchParams();
    const text = next.q ?? q;
    if (text) out.set("q", text);
    if (text && (next.page ?? 1) > 1) out.set("page", String(next.page));
    setParams(out, { replace: true });
  }

  const results = q ? found.data : null;
  return (
    <div className="wrap">
      <header className="page-intro category-head">
        <div>
          <p className="page-intro__kicker">Research library</p>
          <h1>Cybersecurity Research</h1>
          <p className="page-intro__lede">
            Assessments, analyses and technical research. Choose a category to see its documents, or search them all.
          </p>
        </div>
        <SearchToggle value={q} label="Search the whole library" placeholder="Search every report…" onSearch={(text) => update({ q: text })} />
      </header>

      {q ? (
        <section aria-label="Search results" className="category-docs">
          {found.error && <EmptyState message={found.error} />}
          {results && results.reports.length > 0 && (
            <DocGrid>
              {results.reports.map((report) => (
                <DocItem key={report.id} report={report} />
              ))}
            </DocGrid>
          )}
          {results && !results.reports.length && <EmptyState message={`No documents match “${q}”.`} />}
          {results && (
            <Pager
              page={results.page}
              pages={results.pages}
              onPage={(next) => {
                update({ page: next });
                window.scrollTo({ top: 0 });
              }}
            />
          )}
        </section>
      ) : (
        <section aria-labelledby="cats-title" className="section">
          <div className="section__head">
            <h2 id="cats-title">Browse by category</h2>
          </div>
          {categories.error && <EmptyState message={categories.error} />}
          <div className="cat-grid" data-cat-grid="">
            {categories.categories.map((category, index) => (
              <CategoryCard key={category.id} category={category} index={index} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
