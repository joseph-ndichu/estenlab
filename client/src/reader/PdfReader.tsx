// ---------------------------------------------------------------------------
// reader/PdfReader.tsx - v1's reader chrome around the pdf.js engine.
//
// Same markup and classes as v1's document.html: the toolbar (title, page
// box, previous/next, zoom, find, full screen, open in browser), the find
// panel, the scrolling page area and the status bar with Retry.
// Keyboard (as v1):  Ctrl/Cmd+F find · Esc close find · + / = zoom in ·
//                    - zoom out · 0 fit width · → / PgDn next · ← / PgUp back
//
// Loaded on demand (React.lazy): pdf.js is downloaded only by visitors who
// open a report.
// ---------------------------------------------------------------------------

import { useEffect, useRef, useState } from "react";
import { ReaderIcon } from "../components/Icons";
import type { ReportSection } from "../lib/types";
import { PdfEngine, type ReaderState } from "./pdfEngine";

type Props = {
  url: string;
  title: string;
  sections: ReportSection[];
  // The report page shows the contents list and needs the current page.
  onState: (state: ReaderState) => void;
  onEngine: (engine: PdfEngine | null) => void;
};

export default function PdfReader({ url, title, sections, onState, onEngine }: Props) {
  const readerRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const pagesRef = useRef<HTMLDivElement | null>(null);
  const findRef = useRef<HTMLInputElement | null>(null);
  const searchButtonRef = useRef<HTMLButtonElement | null>(null);
  const engineRef = useRef<PdfEngine | null>(null);

  const [state, setState] = useState<ReaderState | null>(null);
  const [attempt, setAttempt] = useState(0); // "Retry" makes a new engine
  const [pageText, setPageText] = useState("1");
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [matchCase, setMatchCase] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);

  // Create the engine (again on Retry); destroy it when leaving the page.
  useEffect(() => {
    const engine = new PdfEngine(url, viewportRef.current!, pagesRef.current!, sections, (next) => {
      setState({ ...next });
      onState({ ...next });
    });
    engineRef.current = engine;
    onEngine(engine);
    void engine.load();
    return () => {
      engine.destroy();
      engineRef.current = null;
      onEngine(null);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url, attempt]);

  // Keep the page box in step, unless the visitor is typing in it.
  useEffect(() => {
    if (state && document.activeElement?.id !== "page-input") setPageText(String(state.page));
  }, [state?.page]); // eslint-disable-line react-hooks/exhaustive-deps

  // Search 200 ms after typing stops (v1).
  useEffect(() => {
    const timer = setTimeout(() => engineRef.current?.search(query, matchCase), 200);
    return () => clearTimeout(timer);
  }, [query, matchCase]);

  function openSearch(open: boolean) {
    setSearchOpen(open);
    if (open) {
      requestAnimationFrame(() => {
        findRef.current?.focus();
        findRef.current?.select();
      });
    } else searchButtonRef.current?.focus();
  }

  // Refit to the new width (at 100%) after the window is resized.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const onResize = () => {
      clearTimeout(timer);
      timer = setTimeout(() => engineRef.current?.refit(), 250);
    };
    const onFullscreen = () => setFullscreen(document.fullscreenElement === readerRef.current);
    window.addEventListener("resize", onResize);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, []);

  const ready = state?.status === "ready";

  // v1's keyboard shortcuts.
  useEffect(() => {
    if (!ready) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const engine = engineRef.current;
      if (!engine) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
        event.preventDefault();
        openSearch(true);
        return;
      }
      if (event.key === "Escape" && searchOpen) {
        openSearch(false);
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? "")) return;
      const actions: Record<string, () => void> = {
        "+": () => void engine.zoom(engine.state.zoom * 1.25),
        "=": () => void engine.zoom(engine.state.zoom * 1.25),
        "-": () => void engine.zoom(engine.state.zoom / 1.25),
        "0": () => void engine.zoom(1),
        ArrowRight: () => engine.goToPage(engine.state.page + 1),
        PageDown: () => engine.goToPage(engine.state.page + 1),
        ArrowLeft: () => engine.goToPage(engine.state.page - 1),
        PageUp: () => engine.goToPage(engine.state.page - 1),
      };
      if (actions[event.key]) {
        event.preventDefault();
        actions[event.key]();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [ready, searchOpen]);

  function goToTypedPage() {
    const number = Number(pageText);
    if (state && Number.isInteger(number) && number >= 1 && number <= state.total) engineRef.current?.goToPage(number);
    else if (state) setPageText(String(state.page));
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await readerRef.current?.requestFullscreen({ navigationUI: "hide" });
    } catch {
      /* The browser may refuse full screen (e.g. inside a preview). */
    }
  }

  const zoomPercent = `${Math.round((state?.zoom ?? 1) * 100)}%`;
  const hits = state?.hits ?? 0;

  return (
    <div className="reader" ref={readerRef}>
      <div aria-label="PDF viewer controls" className="reader__toolbar" role="toolbar">
        <span aria-hidden="true" className="reader__title">
          {title}
        </span>
        <div className="reader__controls">
          <div className="page-nav">
            <button
              aria-label="Previous page"
              className="icon-btn"
              disabled={!ready || state.page <= 1}
              title="Previous page (←)"
              type="button"
              onClick={() => engineRef.current?.goToPage((state?.page ?? 1) - 1)}
            >
              <ReaderIcon.previous />
            </button>
            <label className="visually-hidden" htmlFor="page-input">
              Go to page
            </label>
            <input
              aria-label="Go to page number"
              className="page-input"
              id="page-input"
              inputMode="numeric"
              max={state?.total || undefined}
              min={1}
              type="number"
              value={pageText}
              disabled={!ready}
              onChange={(event) => setPageText(event.target.value)}
              onBlur={goToTypedPage}
              onKeyDown={(event) => event.key === "Enter" && goToTypedPage()}
            />
            <span className="page-total">
              / <span data-page-count="">{state?.total || "-"}</span>
            </span>
            <button
              aria-label="Next page"
              className="icon-btn"
              disabled={!ready || state.page >= state.total}
              title="Next page (→)"
              type="button"
              onClick={() => engineRef.current?.goToPage((state?.page ?? 1) + 1)}
            >
              <ReaderIcon.next />
            </button>
          </div>
          <span aria-hidden="true" className="reader__divider"></span>
          <button
            aria-label="Zoom out"
            className="icon-btn"
            disabled={!ready}
            title="Zoom out (−)"
            type="button"
            onClick={() => void engineRef.current?.zoom((state?.zoom ?? 1) / 1.25)}
          >
            <ReaderIcon.zoomOut />
          </button>
          <button
            aria-label="Zoom level, click to fit width"
            className="zoom-value"
            disabled={!ready}
            title="Click to fit width"
            type="button"
            onClick={() => void engineRef.current?.zoom(1)}
          >
            {zoomPercent}
          </button>
          <button
            aria-label="Zoom in"
            className="icon-btn"
            disabled={!ready}
            title="Zoom in (+)"
            type="button"
            onClick={() => void engineRef.current?.zoom((state?.zoom ?? 1) * 1.25)}
          >
            <ReaderIcon.zoomIn />
          </button>
          <span aria-hidden="true" className="reader__divider"></span>
          <button
            ref={searchButtonRef}
            aria-controls="reader-search"
            aria-expanded={searchOpen}
            aria-label="Find in document"
            className={`icon-btn${searchOpen ? " is-active" : ""}`}
            disabled={!ready}
            title="Find in document (Ctrl+F)"
            type="button"
            onClick={() => openSearch(!searchOpen)}
          >
            <ReaderIcon.search />
          </button>
          <button
            aria-label={fullscreen ? "Exit full screen" : "Full screen"}
            aria-pressed={fullscreen}
            className="icon-btn"
            title={fullscreen ? "Exit full screen" : "Full screen"}
            type="button"
            onClick={() => void toggleFullscreen()}
          >
            {fullscreen ? <ReaderIcon.compress /> : <ReaderIcon.expand />}
          </button>
          <a
            aria-label="Open PDF in browser viewer (new tab)"
            className="icon-btn"
            href={url}
            rel="noopener noreferrer"
            target="_blank"
            title="Open in browser viewer (new tab)"
          >
            <ReaderIcon.open />
          </a>
        </div>
      </div>

      <div className="reader__search" hidden={!searchOpen} id="reader-search">
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            engineRef.current?.search(query, matchCase);
          }}
        >
          <label className="visually-hidden" htmlFor="find-input">
            Find in document
          </label>
          <input
            ref={findRef}
            autoComplete="off"
            className="find-input"
            id="find-input"
            placeholder="Find in document…"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <label className="match-case">
            <input checked={matchCase} type="checkbox" onChange={(event) => setMatchCase(event.target.checked)} /> Match
            case
          </label>
          <button
            aria-label="Previous match"
            className="icon-btn"
            disabled={!hits}
            title="Previous match"
            type="button"
            onClick={() => void engineRef.current?.showHit((state?.currentHit ?? 0) - 1)}
          >
            <ReaderIcon.up />
          </button>
          <button
            aria-label="Next match"
            className="icon-btn"
            disabled={!hits}
            title="Next match"
            type="button"
            onClick={() => void engineRef.current?.showHit((state?.currentHit ?? 0) + 1)}
          >
            <ReaderIcon.down />
          </button>
          <span aria-live="polite" className="match-indicator">
            {!query.trim() ? "" : hits ? `${(state?.currentHit ?? 0) + 1} / ${hits}` : "No matches"}
          </span>
          <button aria-label="Close search" className="icon-btn" title="Close search (Esc)" type="button" onClick={() => openSearch(false)}>
            <ReaderIcon.close />
          </button>
        </form>
      </div>

      <div aria-label="Document pages, scrollable" className="reader__viewport" ref={viewportRef} tabIndex={0}>
        <div className="reader__pages" ref={pagesRef}></div>
      </div>

      <div aria-live="polite" className={`reader__statusbar is-visible${state?.isError ? " is-error" : ""}`} role="status">
        <span>{state?.message ?? "Loading document…"}</span>
        {state?.status === "error" && (
          <button className="btn btn--small" type="button" onClick={() => setAttempt((value) => value + 1)}>
            Retry
          </button>
        )}
      </div>
    </div>
  );
}
