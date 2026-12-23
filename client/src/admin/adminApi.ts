// ---------------------------------------------------------------------------
// admin/adminApi.ts - the admin page's requests to /api/admin.
//
// The sign-in cookie is sent only to our own site (credentials:
// "same-origin"); the browser adds the Origin header the server checks.
//
// Stage one of password checking happens here in the browser: PBKDF2 with a
// public pepper and many iterations. The request sends only the 32-byte
// result, never the password (see worker/src/admin/passwords.ts).
// ---------------------------------------------------------------------------

import { adminPasswordKeys } from "../../../shared/site";

export class AdminError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

const encoder = new TextEncoder();

async function deriveClientKey(password: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    {
      name: "PBKDF2",
      hash: "SHA-256",
      salt: encoder.encode(adminPasswordKeys.pepper),
      iterations: adminPasswordKeys.clientIterations,
    },
    key,
    256,
  );
  return [...new Uint8Array(bits)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

async function request<T>(method: string, path: string, body?: BodyInit, contentType?: string): Promise<T> {
  const response = await fetch(`/api/admin${path}`, {
    method,
    credentials: "same-origin",
    headers: { Accept: "application/json", ...(contentType ? { "Content-Type": contentType } : {}) },
    body,
  });
  const data = (await response.json().catch(() => null)) as { error?: string } | null;
  if (!response.ok) throw new AdminError(data?.error ?? "Something went wrong. Please try again.", response.status);
  return data as T;
}

const json = (value: unknown) => JSON.stringify(value);

export type AdminCategory = { slug: string; name: string; description: string };
export type AdminReport = {
  slug: string;
  title: string;
  category_name: string;
  document_type: string;
  published_on: string;
  status: "final" | "draft";
  source: "content" | "admin";
  pdf_path: string | null;
};
export type ReportInput = {
  title: string;
  category: string;
  type: string;
  published: string;
  abstract: string;
  status: "final" | "draft";
  keywords: string[];
  contents: Array<{ title: string; page: number | null }>;
};

// One report as the edit form needs it (drafts included, never cached).
export type AdminReportDetail = {
  report: {
    slug: string;
    title: string;
    abstract: string;
    published_on: string;
    category_slug: string;
    document_type: string;
    keywords: string[];
    status: "final" | "draft";
    source: "content" | "admin";
  };
  sections: Array<{ title: string; page: number | null }>;
};

export type AdminArticle = { slug: string; title: string; type: "tip" | "long"; published_on: string; status: "final" | "draft" };
export type ArticleInput = {
  title: string;
  summary: string;
  date: string;
  type: "tip" | "long";
  tags: string[];
  status: "final" | "draft";
  body: string;
};
export type ArticlePicture = { file: string; name: string };

export const adminApi = {
  session: () => request<{ username: string }>("GET", "/session"),
  login: async (username: string, password: string) => {
    const derived = await deriveClientKey(password);
    return request<{ username: string }>("POST", "/login", json({ username, derived }), "application/json");
  },
  logout: () => request<{ ok: true }>("POST", "/logout"),
  options: () => request<{ categories: AdminCategory[]; types: string[]; uploadMaxMb: number }>("GET", "/options"),
  reports: () => request<{ reports: AdminReport[] }>("GET", "/reports"),
  report: (slug: string) => request<AdminReportDetail>("GET", `/reports/${encodeURIComponent(slug)}`),
  upload: (file: File) => request<{ uploadId: string }>("POST", "/uploads", file, "application/pdf"),
  create: (input: ReportInput & { uploadId: string }) =>
    request<{ slug: string }>("POST", "/reports", json(input), "application/json"),
  update: (slug: string, input: ReportInput) =>
    request<{ slug: string }>("PUT", `/reports/${encodeURIComponent(slug)}`, json(input), "application/json"),
  remove: (slug: string) => request<{ ok: true }>("DELETE", `/reports/${encodeURIComponent(slug)}`),

  // Articles: a Markdown file and its pictures.
  articles: () => request<{ articles: AdminArticle[] }>("GET", "/articles"),
  article: (slug: string) =>
    request<{ article: ArticleInput & { slug: string }; images: ArticlePicture[] }>("GET", `/articles/${encodeURIComponent(slug)}`),
  uploadPicture: (file: File) =>
    request<ArticlePicture>("POST", `/article-images?name=${encodeURIComponent(file.name)}`, file, file.type || "image/png"),
  preview: (body: string) => request<{ html: string; minutes: number }>("POST", "/articles/preview", json({ body }), "application/json"),
  createArticle: (input: ArticleInput) => request<{ slug: string }>("POST", "/articles", json(input), "application/json"),
  updateArticle: (slug: string, input: ArticleInput) =>
    request<{ slug: string }>("PUT", `/articles/${encodeURIComponent(slug)}`, json(input), "application/json"),
  removeArticle: (slug: string) => request<{ ok: true }>("DELETE", `/articles/${encodeURIComponent(slug)}`),
};
