// ---------------------------------------------------------------------------
// lib/api.ts - every request the website makes to our own API.
//
// All addresses start with /api on our own origin. No cookies are sent
// (there are none), and the browser never contacts another website.
// ---------------------------------------------------------------------------

import type { Article, ArticleSummary, Category, Contact, LibraryQuery, NewsPool, ReportDetail, SearchResult } from "./types";

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

async function getJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(path, { signal, credentials: "omit", headers: { Accept: "application/json" } });
  if (!response.ok) {
    // The server always answers errors with { error, code }.
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new ApiError(body?.error ?? "The server could not answer that request.", response.status);
  }
  return (await response.json()) as T;
}

function withQuery(path: string, params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value !== undefined && value !== "") search.set(key, String(value));
  const text = search.toString();
  return text ? `${path}?${text}` : path;
}

export const api = {
  categories: (signal?: AbortSignal) => getJson<{ categories: Category[] }>("/api/categories", signal),
  category: (slug: string, signal?: AbortSignal) =>
    getJson<{ category: Category }>(`/api/categories/${encodeURIComponent(slug)}`, signal),
  searchReports: (params: LibraryQuery, signal?: AbortSignal) =>
    getJson<SearchResult>(withQuery("/api/reports", params), signal),
  report: (slug: string, signal?: AbortSignal) => getJson<ReportDetail>(`/api/reports/${encodeURIComponent(slug)}`, signal),
  news: (signal?: AbortSignal) => getJson<NewsPool>("/api/news", signal),
  contact: (signal?: AbortSignal) => getJson<Contact>("/api/contact", signal),
  articles: (signal?: AbortSignal) => getJson<{ articles: ArticleSummary[] }>("/api/articles", signal),
  article: (slug: string, signal?: AbortSignal) =>
    getJson<{ article: Article }>(`/api/articles/${encodeURIComponent(slug)}`, signal),
};
