// ---------------------------------------------------------------------------
// news/useNews.ts - the headline pool shared by Home and the News page.
//
// v1's behaviour (js/news-feeds.js + js/news.js):
//   * instant first paint from the pool this browser saved last time,
//     while one request to our own /api/news checks for newer stories
//     (at most once a minute; a 4-second limit)
//   * each visit gets its own mix, chosen once and then FROZEN, so the
//     page never reshuffles while someone is reading. Only an empty band
//     may be filled in when the server answers.
//   * coming back to the tab after a while, or returning with the Back
//     button, counts as a new visit
// ---------------------------------------------------------------------------

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { api } from "../lib/api";
import type { Story } from "../lib/types";
import { cleanPool, pickForVisit, topUp } from "./newsMix";

const POOL_KEY = "tessen.news.pool.v5";
const RECHECK_MS = 60_000;
const TIMEOUT_MS = 4_000;

// ---- The shared pool (one copy for the whole site) ------------------------

function readSavedPool(): Story[] {
  try {
    return cleanPool(JSON.parse(localStorage.getItem(POOL_KEY) ?? "null")?.items);
  } catch {
    return [];
  }
}

type Status = "idle" | "loading" | "ready" | "failed";

let pool: Story[] = readSavedPool();
let status: Status = pool.length ? "ready" : "idle";
let lastCheck = 0;
const listeners = new Set<() => void>();
let snapshot: { pool: Story[]; status: Status } = { pool, status };

function publish() {
  snapshot = { pool, status };
  for (const listener of listeners) listener();
}

// Ask our server for the current pool. Failures keep the saved pool.
function refresh(): void {
  if (Date.now() - lastCheck < RECHECK_MS) return;
  lastCheck = Date.now();
  if (!pool.length) {
    status = "loading";
    publish();
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  api
    .news(controller.signal)
    .then((data) => {
      const incoming = cleanPool(data.items);
      if (incoming.length || !pool.length) pool = incoming;
      status = "ready";
      try {
        localStorage.setItem(POOL_KEY, JSON.stringify({ items: pool, savedAt: Date.now() }));
      } catch {
        /* Optional storage. */
      }
    })
    .catch(() => {
      status = pool.length ? "ready" : "failed";
    })
    .finally(() => {
      clearTimeout(timer);
      publish();
    });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// ---- The hook ---------------------------------------------------------------

export function useNews() {
  const state = useSyncExternalStore(subscribe, () => snapshot);
  // Each mount of a page is a new visit (v1 pages were separate loads).
  const [visit, setVisit] = useState(0);
  const choices = useRef(new Map<string, Story[]>());

  useEffect(() => {
    refresh();
    let hiddenAt = 0;
    const newVisit = () => {
      choices.current.clear();
      setVisit((value) => value + 1);
      refresh();
    };
    const onVisibility = () => {
      if (document.hidden) hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt >= 1000) {
        hiddenAt = 0;
        newVisit();
      }
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) newVisit();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, []);

  // This visit's set for one band. Chosen once, then frozen while it is
  // full. A set that came out short (e.g. chosen from this browser's small
  // saved pool before the server answered) is topped up as soon as more
  // headlines arrive: the cards already shown stay, new ones fill the gaps.
  const choose = useCallback(
    (key: string, values: Story[], count: number): Story[] => {
      const cacheKey = `${visit}|${key}`;
      const existing = choices.current.get(cacheKey) ?? [];
      const chosen = topUp(existing, values, count, (others, wanted, kept) => pickForVisit(others, key, wanted, kept));
      if (chosen !== existing) choices.current.set(cacheKey, chosen);
      return chosen;
    },
    [visit],
  );

  return { pool: state.pool, status: state.status, choose };
}
