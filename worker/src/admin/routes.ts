// ---------------------------------------------------------------------------
// admin/routes.ts - the admin page's API (everything under /api/admin),
// ported from server/src/admin/routes.ts and articles/adminRoutes.ts to
// Pages Functions + D1 + R2.
//
//   POST   /login              sign in (rate-limited; locks after 5 failures)
//   POST   /logout             sign out
//   GET    /session            who is signed in
//   GET    /options            categories and document types for the form
//   GET    /reports            every report, newest first
//   GET    /reports/:slug      one report with its contents (drafts too)
//   POST   /uploads            a PDF (raw application/pdf body) -> uploadId
//   POST   /reports            publish a report from an upload
//   PUT    /reports/:slug      change an uploaded report's details
//   DELETE /reports/:slug      remove an uploaded report and its PDF
//   POST   /article-images     one picture (raw body, ?name=) -> { file }
//   POST   /articles/preview   Markdown -> the HTML visitors would see
//   GET    /articles           every article, drafts too
//   GET    /articles/:slug     one article for editing (with its pictures)
//   POST   /articles           save a new article
//   PUT    /articles/:slug     change an article
//   DELETE /articles/:slug     delete an article and its pictures
//
// Every route except /login needs a signed-in admin; every change must come
// from our own site (Origin check); every input is checked; every change is
// written to the audit log.
// ---------------------------------------------------------------------------

import { renderMarkdown } from "../../../server/src/articles/markdown.js";
import type { Env } from "../types.js";
import { HttpError, json } from "./http.js";
import { CLIENT_KEY_HEX, verifyClientKey, verifyDummy } from "./passwords.js";
import { audit, currentAdmin, endSession, sameOriginOk, startSession, type SignedIn } from "./session.js";
import {
  cleanName,
  deleteDocument,
  deleteImages,
  IMAGE_FILE,
  IMAGE_MAX_BYTES,
  pdfSizeProblem,
  publishPdf,
  saveImage,
  savePendingPdf,
  sweepOrphanImages,
  UPLOAD_MAX_MB,
} from "./storage.js";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const isoNow = (offsetMs = 0) => new Date(Date.now() + offsetMs).toISOString().replace(/\.\d{3}Z$/, "Z");

const readingMinutes = (markdown: string) => Math.max(1, Math.round(markdown.split(/\s+/).filter(Boolean).length / 200));

// ---- Input checks (the shapes the admin page sends) --------------------------

class Input {
  static string(value: unknown, label: string, min: number, max: number): string {
    if (typeof value !== "string") throw new HttpError(400, `${label} is not valid.`, "invalid_input");
    const text = value.trim();
    if (text.length < min) throw new HttpError(400, `${label} is too short.`, "invalid_input");
    if (text.length > max) throw new HttpError(400, `${label} is too long (at most ${max} characters).`, "invalid_input");
    return text;
  }

  static date(value: unknown, label: string): string {
    const text = Input.string(value, label, 10, 10);
    if (!ISO_DATE.test(text) || Number.isNaN(Date.parse(text))) {
      throw new HttpError(400, `${label} must be a date.`, "invalid_input");
    }
    if (Date.parse(text) > Date.now() + 86_400_000) {
      throw new HttpError(400, `${label} is in the future.`, "invalid_input");
    }
    return text;
  }

  static stringList(value: unknown, label: string, maxItems: number, maxLength: number): string[] {
    if (!Array.isArray(value)) throw new HttpError(400, `${label} is not valid.`, "invalid_input");
    return value.map((item) => Input.string(item, label, 1, maxLength)).slice(0, maxItems);
  }
}

type Section = { title: string; page: number | null };

function sections(value: unknown): Section[] {
  if (!Array.isArray(value)) throw new HttpError(400, "Contents is not valid.", "invalid_input");
  return value.slice(0, 200).map((entry) => {
    const item = entry as Record<string, unknown>;
    const title = Input.string(item.title, "A contents entry", 1, 200);
    const page = item.page === null || item.page === undefined ? null : Number(item.page);
    if (page !== null && (!Number.isInteger(page) || page < 1)) {
      throw new HttpError(400, "A contents page must be a whole number of one or more.", "invalid_input");
    }
    return { title, page };
  });
}

async function readJson(request: Request, limitBytes: number): Promise<Record<string, unknown>> {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > limitBytes) throw new HttpError(400, "The input is too long.", "invalid_input");
  const text = await request.text();
  if (text.length > limitBytes) throw new HttpError(400, "The input is too long.", "invalid_input");
  try {
    const body = JSON.parse(text);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error("shape");
    return body as Record<string, unknown>;
  } catch {
    throw new HttpError(400, "The input could not be read.", "invalid_input");
  }
}

// ---- Sign-in rate limiting ---------------------------------------------------
//
// 10 sign-in attempts per 15 minutes per address, on top of the account
// lock (5 failures lock it for 15 minutes). The per-address list lives in
// this Worker's memory, so it is best effort: a fresh isolate starts empty.
// The account lock in the database is the control that cannot be reset.

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;
const attempts = new Map<string, { count: number; resetAt: number }>();

function tooManyAttempts(ip: string): boolean {
  const entry = attempts.get(ip);
  if (!entry || Date.now() > entry.resetAt) return false;
  return entry.count >= 10;
}

function recordAttempt(ip: string): void {
  const entry = attempts.get(ip);
  if (!entry || Date.now() > entry.resetAt) {
    attempts.set(ip, { count: 1, resetAt: Date.now() + 15 * 60_000 });
    return;
  }
  entry.count += 1;
}

// ---- The admin address book -------------------------------------------------

type AdminRow = { id: number; username: string; password_hash: string; locked_until: string | null; failed_attempts: number };

async function adminByUsername(env: Env, username: string): Promise<AdminRow | null> {
  const [row] = (
    await env.DB.prepare("select id, username, password_hash, failed_attempts, locked_until from admin_users where username = ?1")
      .bind(username)
      .all<AdminRow>()
  ).results;
  return row ?? null;
}

// ---- The router ---------------------------------------------------------------

export async function handleAdmin(request: Request, env: Env, url: URL): Promise<Response> {
  const method = request.method;
  const path = url.pathname.slice("/api/admin".length) || "/";
  const ip = (request.headers.get("cf-connecting-ip") ?? "").slice(0, 60);

  if (method !== "GET" && method !== "POST" && method !== "PUT" && method !== "DELETE") {
    return json({ error: "Method not allowed", code: "method_not_allowed" }, 405, { Allow: "GET, POST, PUT, DELETE" });
  }

  // Every change must come from a page on our own site.
  if (!sameOriginOk(request)) {
    return json({ error: "This request must come from the EstenLab admin page.", code: "bad_origin" }, 403);
  }

  // ---- Signing in -----------------------------------------------------------
  if (method === "POST" && path === "/login") {
    if (tooManyAttempts(ip)) {
      return json({ error: `Too many attempts. Try again in ${LOCK_MINUTES} minutes.`, code: "locked" }, 429);
    }
    recordAttempt(ip);
    const body = await readJson(request, 4_000);
    const username = Input.string(body.username, "Username", 1, 40).toLowerCase();
    const clientKey = typeof body.derived === "string" ? body.derived : "";
    if (!CLIENT_KEY_HEX.test(clientKey)) throw new HttpError(400, "Enter your username and password.", "invalid_input");

    const admin = await adminByUsername(env, username);
    // An unknown username costs the same as a wrong password: nothing to learn.
    const valid = await (admin ? verifyClientKey(clientKey, admin.password_hash) : verifyDummy(clientKey));

    if (admin && Boolean(admin.locked_until && admin.locked_until > isoNow())) {
      await audit(env, request, username, "login_locked");
      return json({ error: `Too many failed attempts. Try again in ${LOCK_MINUTES} minutes.`, code: "locked" }, 429);
    }
    if (!admin || !valid) {
      if (admin) {
        const failures = admin.failed_attempts + 1;
        await env.DB.prepare(
          "update admin_users set failed_attempts = ?1, locked_until = ?2 where id = ?3",
        )
          .bind(failures, failures >= MAX_FAILURES ? isoNow(LOCK_MINUTES * 60_000) : null, admin.id)
          .run();
      }
      await audit(env, request, username, "login_failed", username);
      return json({ error: "Wrong username or password.", code: "bad_login" }, 401);
    }

    await env.DB.prepare("update admin_users set failed_attempts = 0, locked_until = null, last_login_at = ?1 where id = ?2")
      .bind(isoNow(), admin.id)
      .run();
    const setCookie = await startSession(env, request, admin.id);
    await audit(env, request, username, "login");
    return json({ username }, 200, { "set-cookie": setCookie });
  }

  if (method === "POST" && path === "/logout") {
    const clearCookie = await endSession(env, request);
    return json({ ok: true }, 200, { "set-cookie": clearCookie });
  }

  // ---- Everything below needs a signed-in admin ---------------------------
  const admin = await currentAdmin(env, request);
  if (!admin) return json({ error: "Please sign in.", code: "signed_out" }, 401);

  if (method === "GET" && path === "/session") return json({ username: admin.username });

  if (method === "GET" && path === "/options") {
    const [categories, types] = await Promise.all([
      env.DB.prepare("select slug, name, description from categories order by sort_order, name").all<{
        slug: string;
        name: string;
        description: string;
      }>(),
      env.DB.prepare("select distinct document_type as value from reports order by 1").all<{ value: string }>(),
    ]);
    const defaults = ["Technical Report", "Case Study", "Research Paper", "Working Paper", "Playbook", "Design Document", "White Paper"];
    return json({
      categories: categories.results ?? [],
      types: [...new Set([...(types.results ?? []).map((row) => row.value), ...defaults])].sort(),
      uploadMaxMb: UPLOAD_MAX_MB,
    });
  }

  // ---- Reports --------------------------------------------------------------
  if (method === "GET" && path === "/reports") {
    const reports = await env.DB.prepare(
      `select r.slug, r.title, c.name as category_name, r.document_type, r.published_on, r.status, r.source, r.pdf_path
         from reports r join categories c on c.id = r.category_id
        order by r.published_on desc, r.id desc`,
    ).all();
    return json({ reports: reports.results ?? [] });
  }

  const reportMatch = /^\/reports\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(path);

  if (method === "GET" && reportMatch) {
    const slug = reportMatch[1];
    const [report] = (
      await env.DB.prepare(
        `select r.slug, r.title, r.abstract, r.published_on, c.slug as category_slug, r.document_type,
                r.keywords, r.status, r.source
           from reports r join categories c on c.id = r.category_id where r.slug = ?1`,
      )
        .bind(slug)
        .all()
    ).results as Array<Record<string, unknown>>;
    if (!report) throw new HttpError(404, "Report not found.", "report_not_found");
    const sections = await env.DB.prepare("select title, page from report_sections where report_id = (select id from reports where slug = ?1) order by position")
      .bind(slug)
      .all<{ title: string; page: number | null }>();
    return json({
      report: { ...report, keywords: list(report.keywords) },
      sections: sections.results ?? [],
    });
  }

  if (method === "POST" && path === "/uploads") {
    const type = (request.headers.get("content-type") ?? "").split(";")[0];
    if (type !== "application/pdf") return json({ error: "Choose a PDF file to upload.", code: "no_file" }, 400);
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (!bytes.length) return json({ error: "Choose a PDF file to upload.", code: "no_file" }, 400);
    const problem = pdfSizeProblem(bytes);
    if (problem) return json({ error: problem, code: "bad_pdf" }, 400);
    const uploadId = await savePendingPdf(env, bytes);
    await audit(env, request, admin.username, "upload", `${bytes.length} bytes`);
    return json({ uploadId }, 201);
  }

  if (method === "POST" && path === "/reports") {
    const body = await readJson(request, 100_000);
    const input = reportInput(body, true);
    const slug = await uniqueSlug(env, "reports", slugFromTitle(input.title, "report"));
    const category = await env.DB.prepare("select id from categories where slug = ?1").bind(input.category).first<{ id: number }>();
    if (!category) return json({ error: "Choose a category.", code: "invalid_input" }, 400);
    let pdfPath: string | null = null;
    const uploadId = input.uploadId;
    if (!uploadId) throw new HttpError(400, "UploadId is not valid. Please upload the PDF again.", "invalid_input");
    try {
      pdfPath = await publishPdf(env, uploadId, slug);
      await env.DB.batch([
        env.DB.prepare(
          `insert into reports (slug, title, abstract, author, published_on, category_id, document_type, keywords,
                                pdf_path, status, source)
           values (?1, ?2, ?3, 'EstenLab', ?4, ?5, ?6, ?7, ?8, ?9, 'admin')`,
        ).bind(slug, input.title, input.abstract, input.published, category.id, input.type, JSON.stringify(input.keywords), pdfPath, input.status),
        ...input.contents.map((section, position) =>
          env.DB.prepare(
            "insert into report_sections (report_id, position, title, page) values ((select id from reports where slug = ?1), ?2, ?3, ?4)",
          ).bind(slug, position, section.title, section.page),
        ),
      ]);
    } catch (error) {
      await deleteDocument(env, pdfPath); // never leave an orphan file behind
      throw error;
    }
    await audit(env, request, admin.username, "report_create", slug);
    return json({ slug }, 201);
  }

  if (method === "PUT" && reportMatch) {
    const slug = reportMatch[1];
    const managed = await uploadedReport(env, slug);
    const body = await readJson(request, 100_000);
    const input = reportInput(body, false);
    const category = await env.DB.prepare("select id from categories where slug = ?1").bind(input.category).first<{ id: number }>();
    if (!category) return json({ error: "Choose a category.", code: "invalid_input" }, 400);
    await env.DB.batch([
      env.DB.prepare(
        `update reports set title = ?2, abstract = ?3, published_on = ?4, category_id = ?5, document_type = ?6,
            keywords = ?7, status = ?8 where id = ?1`,
      ).bind(managed.id, input.title, input.abstract, input.published, category.id, input.type, JSON.stringify(input.keywords), input.status),
      env.DB.prepare("delete from report_sections where report_id = ?1").bind(managed.id),
      ...input.contents.map((section, position) =>
        env.DB.prepare("insert into report_sections (report_id, position, title, page) values (?1, ?2, ?3, ?4)")
          .bind(managed.id, position, section.title, section.page),
      ),
    ]);
    await audit(env, request, admin.username, "report_update", slug);
    return json({ slug });
  }

  if (method === "DELETE" && reportMatch) {
    const slug = reportMatch[1];
    const managed = await uploadedReport(env, slug);
    await env.DB.prepare("delete from reports where id = ?1").bind(managed.id).run();
    await deleteDocument(env, managed.pdf_path);
    await audit(env, request, admin.username, "report_delete", slug);
    return json({ ok: true });
  }

  // ---- Articles -------------------------------------------------------------
  if (method === "POST" && path === "/article-images") {
    const type = (request.headers.get("content-type") ?? "").split(";")[0];
    if (!["image/png", "image/jpeg", "image/webp"].includes(type)) {
      return json({ error: "Choose a PNG, JPG or WebP picture.", code: "bad_image" }, 400);
    }
    const bytes = new Uint8Array(await request.arrayBuffer());
    if (!bytes.length || bytes.length > IMAGE_MAX_BYTES) {
      return json({ error: "Choose a picture to upload (10 MB at most).", code: "bad_image" }, 400);
    }
    const saved = await saveImage(env, bytes, url.searchParams.get("name") ?? "picture");
    if (!saved.file) return json({ error: `"${cleanName(url.searchParams.get("name") ?? "")}" could not be read as a picture.`, code: "bad_image" }, 400);
    await sweepOrphanImages(env);
    await audit(env, request, admin.username, "article_image", saved.name);
    return json(saved, 201);
  }

  if (method === "POST" && path === "/articles/preview") {
    const body = await readJson(request, 400_000);
    const markdown = Input.string(body.body, "Text", 0, 200_000);
    return json({ html: renderMarkdown(markdown), minutes: readingMinutes(markdown) });
  }

  if (method === "GET" && path === "/articles") {
    const articles = await env.DB.prepare(
      "select slug, title, type, published_on, status, updated_at from articles order by published_on desc, id desc",
    ).all();
    return json({ articles: articles.results ?? [] });
  }

  const articleMatch = /^\/articles\/([a-z0-9]+(?:-[a-z0-9]+)*)$/.exec(path);

  if (method === "GET" && articleMatch) {
    const slug = articleMatch[1];
    const [article] = (
      await env.DB.prepare(
        "select slug, title, summary, body, published_on as date, type, tags, status from articles where slug = ?1",
      )
        .bind(slug)
        .all<Record<string, unknown>>()
    ).results;
    if (!article) throw new HttpError(404, "Article not found.", "not_found");
    const images = await env.DB.prepare("select file, name from article_images where article_id = (select id from articles where slug = ?1) order by id")
      .bind(slug)
      .all<{ file: string; name: string }>();
    return json({
      article: { ...article, tags: list(article.tags) },
      images: images.results ?? [],
    });
  }

  if (method === "POST" && path === "/articles") {
    const body = await readJson(request, 400_000);
    const input = articleInput(body);
    const slug = await uniqueSlug(env, "articles", slugFromTitle(input.title, "article"));
    let createdId: number | null = null;
    try {
      const inserted = await env.DB.prepare(
        `insert into articles (slug, title, summary, body, author, published_on, status, type, tags)
         values (?1, ?2, ?3, ?4, 'EstenLab', ?5, ?6, ?7, ?8)`,
      )
        .bind(slug, input.title, input.summary, input.body, input.date, input.status, input.type, JSON.stringify(input.tags))
        .run();
      const newId = Number(inserted.meta.last_row_id ?? 0);
      if (!newId) throw new HttpError(500, "The article could not be saved.", "server_error");
      createdId = newId;
      const dropped = await attachPictures(env, newId, input.body);
      await deleteImages(env, dropped);
    } catch (error) {
      if (createdId) await env.DB.prepare("delete from articles where id = ?1").bind(createdId).run();
      throw error;
    }
    await audit(env, request, admin.username, "article_create", slug);
    return json({ slug }, 201);
  }

  if (method === "PUT" && articleMatch) {
    const slug = articleMatch[1];
    const body = await readJson(request, 400_000);
    const input = articleInput(body);
    const existing = await env.DB.prepare("select id from articles where slug = ?1").bind(slug).first<{ id: number }>();
    if (!existing) throw new HttpError(404, "Article not found.", "not_found");
    await env.DB.prepare(
      `update articles set title = ?2, summary = ?3, body = ?4, published_on = ?5, status = ?6, type = ?7, tags = ?8,
          updated_at = ?9 where id = ?1`,
    )
      .bind(existing.id, input.title, input.summary, input.body, input.date, input.status, input.type, JSON.stringify(input.tags), isoNow())
      .run();
    const dropped = await attachPictures(env, existing.id, input.body);
    await deleteImages(env, dropped);
    await audit(env, request, admin.username, "article_update", slug);
    return json({ slug });
  }

  if (method === "DELETE" && articleMatch) {
    const slug = articleMatch[1];
    const images = await env.DB.prepare(
      "select i.file from article_images i join articles a on a.id = i.article_id where a.slug = ?1",
    )
      .bind(slug)
      .all<{ file: string }>();
    const removed = await env.DB.prepare("delete from articles where slug = ?1 returning id").bind(slug).run();
    if (!removed.meta.changes) throw new HttpError(404, "Article not found.", "not_found");
    await deleteImages(env, (images.results ?? []).map((row) => row.file));
    await audit(env, request, admin.username, "article_delete", slug);
    return json({ ok: true });
  }

  return json({ error: "Not found", code: "not_found" }, 404);
}

// ---- Shared helpers ---------------------------------------------------------

const list = (value: unknown): string[] => {
  try {
    const parsed = JSON.parse(String(value ?? "[]"));
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
};

// "Zero-Trust Design: Identity" -> "zero-trust-design-identity" (max 80).
function slugFromTitle(title: string, fallback: string): string {
  const slug = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (slug.length <= 80) return slug || fallback;
  const cut = slug.slice(0, 81);
  return cut.slice(0, cut.lastIndexOf("-")) || slug.slice(0, 80);
}

// A unique address: "title", then "title-2", "title-3"...
async function uniqueSlug(env: Env, table: "reports" | "articles", base: string): Promise<string> {
  const taken = new Set(
    (
      await env.DB.prepare(`select slug from ${table} where slug = ?1 or slug like ?2`)
        .bind(base, `${base}-%`)
        .all<{ slug: string }>()
    ).results.map((row) => row.slug),
  );
  let slug = base;
  for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
  return slug;
}

// Only reports uploaded here can be changed here; reports from content/
// files are changed by editing their file (or content:load would undo it).
async function uploadedReport(env: Env, slug: string): Promise<{ id: number; pdf_path: string | null }> {
  const report = await env.DB.prepare("select id, pdf_path, source from reports where slug = ?1")
    .bind(slug)
    .first<{ id: number; pdf_path: string | null; source: string }>();
  if (!report) throw new HttpError(404, "Report not found.", "report_not_found");
  if (report.source !== "admin") {
    throw new HttpError(409, "This report comes from the content files. Change it in content/reports/ instead.", "managed_by_files");
  }
  return { id: report.id, pdf_path: report.pdf_path };
}

type ReportInput = {
  title: string;
  category: string;
  type: string;
  published: string;
  abstract: string;
  status: "final" | "draft";
  keywords: string[];
  contents: Section[];
  uploadId?: string;
};

function reportInput(body: Record<string, unknown>, withUpload: boolean): ReportInput {
  const title = Input.string(body.title, "Title", 5, 250);
  const category = Input.string(body.category, "Category", 1, 120);
  if (!SLUG.test(category)) throw new HttpError(400, "Category is not valid.", "invalid_input");
  const type = Input.string(body.type, "Type", 2, 60);
  if (!/^[\p{L}\p{N} &'().,-]{2,60}$/u.test(type)) throw new HttpError(400, "Type must be a short document type, e.g. Technical Report.", "invalid_input");
  const published = Input.date(body.published, "Publication date");
  const abstract = Input.string(body.abstract ?? "", "Summary", 0, 4000);
  const status = body.status === "draft" ? "draft" : body.status === "final" ? "final" : null;
  if (!status) throw new HttpError(400, "Status must be final or draft.", "invalid_input");
  const keywords = Input.stringList(body.keywords ?? [], "Keyword", 20, 60);
  const contents = sections(body.contents);
  let uploadId: string | undefined;
  if (withUpload) {
    uploadId = typeof body.uploadId === "string" ? body.uploadId : "";
    if (!UUID.test(uploadId)) throw new HttpError(400, "UploadId is not valid. Please upload the PDF again.", "invalid_input");
  }
  return { title, category, type, published, abstract, status, keywords, contents, uploadId };
}

type ArticleInput = {
  title: string;
  summary: string;
  date: string;
  type: "tip" | "long";
  tags: string[];
  status: "final" | "draft";
  body: string;
};

function articleInput(body: Record<string, unknown>): ArticleInput {
  return {
    title: Input.string(body.title, "Title", 3, 160),
    summary: Input.string(body.summary, "Summary", 10, 300),
    date: Input.date(body.date, "Date"),
    type: body.type === "tip" ? "tip" : body.type === "long" ? "long" : (() => {
      throw new HttpError(400, "Type must be tip or long.", "invalid_input");
    })(),
    tags: Input.stringList(body.tags ?? [], "Tag", 8, 40),
    status: body.status === "draft" ? "draft" : body.status === "final" ? "final" : (() => {
      throw new HttpError(400, "Status must be final or draft.", "invalid_input");
    })(),
    body: Input.string(body.body, "Text", 1, 200_000),
  };
}

// The picture files the text uses (only well-formed picture lines count).
function picturesUsed(markdown: string): string[] {
  const files = new Set<string>();
  for (const line of markdown.split("\n")) {
    const match = /^!\[([^\]]*)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)$/.exec(line.trim());
    if (match && /^\/article-images\/[a-f0-9]{32}\.(?:webp|jpg|png)$/.test(match[2])) {
      files.add(match[2].slice("/article-images/".length));
    }
  }
  return [...files];
}

// Tie the pictures the text uses to the article; return the ones it dropped.
async function attachPictures(env: Env, articleId: number, markdown: string): Promise<string[]> {
  const used = picturesUsed(markdown);
  const dropped: string[] = [];
  if (used.length) {
    const placeholders = used.map(() => "?").join(", ");
    const attached = await env.DB.prepare(
      `update article_images set article_id = ?1 where file in (${placeholders}) and (article_id is null or article_id = ?1)`,
    )
      .bind(articleId, ...used)
      .run();
    if ((attached.meta.changes ?? 0) < used.length) {
      throw new HttpError(400, "A picture in the text was not uploaded with this article. Add it again.", "missing_picture");
    }
  }
  const orphans = await env.DB.prepare(
    `select file from article_images where article_id = ?1${used.length ? ` and file not in (${used.map(() => "?").join(", ")})` : ""}`,
  )
    .bind(articleId, ...used)
    .all<{ file: string }>();
  for (const row of orphans.results ?? []) dropped.push(row.file);
  return dropped;
}
