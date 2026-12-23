// ---------------------------------------------------------------------------
// pages/ReportPage.tsx - one report (v1's report-<slug>.html, js/document.js).
//
// v1's layout: the heading block, then two columns - the side panel
// (abstract, document details, keywords, contents, related documents) and
// the embedded PDF reader. No breadcrumbs or Back buttons (v1 choice).
// On narrow screens the reader comes before the side panel, so the abstract
// is shown on its own above the reader instead.
// ---------------------------------------------------------------------------

import { lazy, Suspense, useCallback, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { reportMeta } from "../../../shared/seo";
import { api } from "../lib/api";
import { formatDate, paths } from "../lib/format";
import { useApi } from "../lib/useApi";
import { useMeta } from "../lib/useMeta";
import type { PdfEngine, ReaderState, ResolvedSection } from "../reader/pdfEngine";

const PdfReader = lazy(() => import("../reader/PdfReader"));

// "2.1 Scope" sits under "2. Background" (v1's document-contents.js).
function depthOf(title: string): number {
  // eslint-disable-next-line security/detect-unsafe-regex -- linear: two optional groups, no repetition
  const number = /^(\d+)(?:\.(\d+))?(?:\.(\d+))?\.?\s/.exec(title);
  return number?.[3] ? 3 : number?.[2] ? 2 : 1;
}

type TocNode = { section: ResolvedSection; index: number; children: TocNode[] };

// Turn the flat list into nested lists, never skipping a level.
function buildTree(sections: ResolvedSection[]): TocNode[] {
  const root: TocNode[] = [];
  const stack: Array<{ depth: number; children: TocNode[] }> = [{ depth: 0, children: root }];
  sections.forEach((section, index) => {
    const depth = Math.min(depthOf(section.title), stack[stack.length - 1].depth + 1);
    while (stack.length > 1 && stack[stack.length - 1].depth >= depth) stack.pop();
    const node: TocNode = { section, index, children: [] };
    stack[stack.length - 1].children.push(node);
    stack.push({ depth, children: node.children });
  });
  return root;
}

function Contents({ nodes, active, onSelect, sub = false }: { nodes: TocNode[]; active: number; onSelect: (page: number) => void; sub?: boolean }) {
  return (
    <ol className={sub ? "toc-list toc-list--sub" : "toc-list"}>
      {nodes.map((node) => (
        <li key={node.index}>
          <button
            aria-current={node.index === active ? "location" : undefined}
            className={`toc-link${node.index === active ? " is-active" : ""}`}
            type="button"
            onClick={() => onSelect(node.section.page)}
          >
            {node.section.title}
          </button>
          {node.children.length > 0 && <Contents nodes={node.children} active={active} onSelect={onSelect} sub />}
        </li>
      ))}
    </ol>
  );
}

export function ReportPage() {
  const { slug = "" } = useParams();
  const { data, loading, error, status } = useApi((signal) => api.report(slug, signal), [slug]);
  const [reader, setReader] = useState<ReaderState | null>(null);
  const [engine, setEngine] = useState<PdfEngine | null>(null);
  const onState = useCallback((state: ReaderState) => setReader(state), []);
  const onEngine = useCallback((value: PdfEngine | null) => setEngine(value), []);

  useMeta(loading ? null : reportMeta(data?.report ?? null));

  if (loading && !data) {
    return (
      <div className="wrap">
        <p className="empty">Opening the document…</p>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="wrap">
        <div className="missing-panel">
          <h1>{status === 404 ? "Document not found" : "This document could not be loaded"}</h1>
          <p>
            {status === 404
              ? "The requested document is not in the catalogue. It may have been renamed or removed."
              : error}
          </p>
          <Link className="btn" to="/research">
            Browse research library
          </Link>
        </div>
      </div>
    );
  }

  const { report, sections, related } = data;
  const resolved = reader?.sections ?? [];
  let active = -1;
  resolved.forEach((section, index) => {
    if (section.page <= (reader?.page ?? 1)) active = index;
  });
  const facts: Array<[string, string]> = [
    ["Published", formatDate(report.published_on)],
    ["Category", report.category_name],
    ["Type", report.document_type],
    ["Format", "PDF"],
    ["Tools", report.tools.join(", ") || "None"],
  ];

  return (
    <div className="wrap">
      {!report.pdf_path && (
        <div className="notices" role="note">
          <p className="notice">This document is not available yet.</p>
        </div>
      )}
      <header className="doc-head">
        <p className="doc-head__kicker">
          {report.document_type}
        </p>
        <h1 className="doc-head__title">{report.title}</h1>
        {report.subtitle && <p className="doc-head__subtitle">{report.subtitle}</p>}
        <p className="doc-head__byline">
          <time dateTime={report.published_on}>{formatDate(report.published_on)}</time> · {report.category_name}
        </p>
      </header>

      {/* Phones and tablets: the abstract comes first, above the reader. */}
      {report.abstract && (
        <section aria-labelledby="abstract-top" className="doc-abstract-top">
          <h2 className="block-title" id="abstract-top">
            Abstract
          </h2>
          <p>{report.abstract}</p>
        </section>
      )}

      <div className="doc-layout">
        <aside aria-label="Document information" className="doc-aside">
          {report.abstract && (
            <section className="doc-aside__block doc-aside__abstract">
              <h2 className="block-title">Abstract</h2>
              <p>{report.abstract}</p>
            </section>
          )}
          <section className="doc-aside__block">
            <h2 className="block-title">Document details</h2>
            <dl className="facts">
              {facts.map(([label, value]) => (
                <div className="fact" key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </section>
          {report.keywords.length > 0 && (
            <section className="doc-aside__block">
              <h2 className="block-title">Keywords</h2>
              <ul className="kw-list" aria-label="Keywords">
                {report.keywords.map((keyword) => (
                  <li key={keyword}>{keyword}</li>
                ))}
              </ul>
            </section>
          )}
          {resolved.length > 0 && (
            <section className="doc-aside__block">
              <h2 className="block-title">Contents</h2>
              <nav aria-label="Document contents">
                <Contents
                  nodes={buildTree(resolved)}
                  active={active}
                  onSelect={(page) => {
                    engine?.goToPage(page);
                    engine?.flashPage(page);
                  }}
                />
              </nav>
            </section>
          )}
          {related.length > 0 && (
            <section className="doc-aside__block">
              <h2 className="block-title">Related documents</h2>
              <ul className="related">
                {related.map((other) => (
                  <li key={other.id}>
                    <Link to={paths.report(other.slug)}>{other.title}</Link>
                    <span className="related__meta">
                      {other.document_type} · {formatDate(other.published_on)}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </aside>

        {report.pdf_path && (
          <section aria-label="PDF reader" className="doc-reader">
            <h2 className="doc-reader__label" id="reader">
              Document viewer
            </h2>
            <Suspense fallback={<p className="empty">Preparing the reader…</p>}>
              <PdfReader
                key={report.slug}
                url={report.pdf_path}
                title={report.title}
                sections={sections}
                onState={onState}
                onEngine={onEngine}
              />
            </Suspense>
          </section>
        )}
      </div>
    </div>
  );
}
