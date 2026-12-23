// ---------------------------------------------------------------------------
// lib/useCategories.ts - the practice areas, shared by every page.
//
// The footer, Home and Research all need the category list. The last list
// is shown at once, and each page that opens asks for a fresh copy in the
// background (one request at a time), so a newly published report's count
// appears without reloading the site. The server answers "not modified"
// (a tiny 304) when nothing changed.
// ---------------------------------------------------------------------------

import { useEffect, useSyncExternalStore } from "react";
import { api } from "./api";
import type { Category } from "./types";

let categories: Category[] = [];
let state: { categories: Category[]; loading: boolean; error: string | null } = { categories, loading: true, error: null };
let inFlight = false;
const listeners = new Set<() => void>();

// Ask for the current list. Keeps showing the previous one meanwhile; an
// error is shown only if there is nothing to show.
export function refreshCategories(): void {
  if (inFlight) return;
  inFlight = true;
  api
    .categories()
    .then((data) => {
      categories = data.categories;
      state = { categories, loading: false, error: null };
    })
    .catch(() => {
      state = {
        categories,
        loading: false,
        error: categories.length ? null : "The research categories could not be loaded. Please try again later.",
      };
    })
    .finally(() => {
      inFlight = false;
      listeners.forEach((listener) => listener());
    });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

// The full state (for pages that show loading and errors). Each page that
// opens refreshes the list.
export function useCategoryState() {
  useEffect(refreshCategories, []);
  return useSyncExternalStore(subscribe, () => state);
}

// Just the list (for the footer, which shows nothing until it arrives).
export function useCategories(): Category[] {
  return useCategoryState().categories;
}
