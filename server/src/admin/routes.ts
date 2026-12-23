// ---------------------------------------------------------------------------
// admin/routes.ts - the admin page's API (everything under /api/admin).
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
//   ...and the articles' routes (articles/adminRoutes.ts)
//
// Every route except /login needs a signed-in admin; every change must come
// from our own site (Origin check); every input is checked with Zod; every
// change is written to the audit log.
// ---------------------------------------------------------------------------

import express, { Router } from "express";
import { z } from "zod";
import { config } from "../config.js";
import { adminPool, adminQuery } from "../db.js";
import { HttpError } from "../http/errors.js";
import { rateLimit, validate } from "../http/middleware.js";
import { SLUG, slugParams } from "../library/schemas.js";
import { dummyPasswordHash, verifyPassword } from "./passwords.js";
import { audit, endSession, requireAdmin, sameOrigin, startSession } from "./session.js";
import { slugFromTitle } from "./slug.js";
import { articleAdminRouter } from "../articles/adminRoutes.js";
import { publishUpload, removeDocument, savePendingUpload } from "./uploads.js";

export const adminRouter = Router();

// Admin pages and answers are never cached anywhere.
adminRouter.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store");
  next();
});
adminRouter.use(sameOrigin);
adminRouter.use(rateLimit(120));

// ---- Signing in ---------------------------------------------------------------

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;

const loginBody = z.object({
  username: z.string().trim().toLowerCase().min(1).max(40),
  password: z.string().min(1).max(200),
});

// 10 sign-in attempts per 15 minutes per address, on top of the account lock.
adminRouter.post("/login", rateLimit(10, 15 * 60_000), express.json({ limit: "4kb" }), async (req, res) => {
  const parsed = loginBody.safeParse(req.body);
  if (!parsed.success) throw new HttpError(400, "Enter your username and password.", "invalid_input");
  const { username, password } = parsed.data;

  const [admin] = await adminQuery<{ id: number; password_hash: string; locked: boolean }>(
    "select id, password_hash, coalesce(locked_until > now(), false) as locked from admins where username = $1",
    [username],
  );
  // Unknown usernames take as long as wrong passwords: nothing to learn.
  const valid = await verifyPassword(password, admin?.password_hash ?? (await dummyPasswordHash()));

  if (admin?.locked) {
    await audit(req, admin.id, "login_locked");
    throw new HttpError(429, `Too many failed attempts. Try again in ${LOCK_MINUTES} minutes.`, "locked");
  }
  if (!admin || !valid) {
    if (admin) {
      await adminQuery(
        `update admins set failed_attempts = failed_attempts + 1,
           locked_until = case when failed_attempts + 1 >= $2 then now() + make_interval(mins => $3) end
         where id = $1`,
        [admin.id, MAX_FAILURES, LOCK_MINUTES],
      );
    }
    await audit(req, admin?.id ?? null, "login_failed", username);
    throw new HttpError(401, "Wrong username or password.", "bad_login");
  }

  await adminQuery("update admins set failed_attempts = 0, locked_until = null, last_login_at = now() where id = $1", [admin.id]);
  await startSession(res, admin.id);
  await audit(req, admin.id, "login");
  res.json({ username });
});

adminRouter.post("/logout", async (req, res) => {
  await endSession(req, res);
  res.json({ ok: true });
});

// ---- Everything below needs a signed-in admin -----------------------------

adminRouter.use(requireAdmin);

adminRouter.get("/session", (_req, res) => {
  res.json({ username: res.locals.admin.username });
});

adminRouter.get("/options", async (_req, res) => {
  const [categories, types] = await Promise.all([
    adminQuery<{ slug: string; name: string; description: string }>(
      "select slug, name, description from categories order by sort_order, name",
    ),
    adminQuery<{ value: string }>("select distinct document_type as value from reports order by 1"),
  ]);
  const defaults = ["Technical Report", "Case Study", "Research Paper", "Working Paper", "Playbook", "Design Document", "White Paper"];
  res.json({
    categories,
    types: [...new Set([...types.map((t) => t.value), ...defaults])].sort(),
    // The page checks the size before uploading, using the server's own limit.
    uploadMaxMb: config.uploadMaxBytes / (1024 * 1024),
  });
});

adminRouter.get("/reports", async (_req, res) => {
  const reports = await adminQuery(
    `select r.slug, r.title, c.name as category_name, r.document_type, r.published_on, r.status, r.source, r.pdf_path
       from reports r join categories c on c.id = r.category_id
      order by r.published_on desc, r.id desc`,
  );
  res.json({ reports });
});

// One report for the edit form. The public API hides drafts and may be
// cached; this one shows every report and is never cached.
adminRouter.get("/reports/:slug", validate("params", slugParams), async (_req, res) => {
  const [report] = await adminQuery<{ id: number }>(
    `select r.id, r.slug, r.title, r.abstract, r.published_on, c.slug as category_slug, r.document_type,
            r.keywords, r.status, r.source
       from reports r join categories c on c.id = r.category_id where r.slug = $1`,
    [res.locals.input.slug],
  );
  if (!report) throw new HttpError(404, "Report not found.", "report_not_found");
  const sections = await adminQuery("select title, page from report_sections where report_id = $1 order by position", [report.id]);
  const { id: _id, ...details } = report;
  res.json({ report: details, sections });
});

// ---- Uploading and publishing ---------------------------------------------------

// The PDF arrives as the raw request body (no form parsing library needed).
adminRouter.post(
  "/uploads",
  express.raw({ type: "application/pdf", limit: config.uploadMaxBytes }),
  async (req, res) => {
    if (!Buffer.isBuffer(req.body) || !req.body.length) throw new HttpError(400, "Choose a PDF file to upload.", "no_file");
    const uploadId = await savePendingUpload(req.body);
    await audit(req, res.locals.admin.id, "upload", `${req.body.length} bytes`);
    res.status(201).json({ uploadId });
  },
);

const docType = z
  .string()
  .trim()
  .regex(/^[\p{L}\p{N} &'().,-]{2,60}$/u, "must be a short document type, e.g. Technical Report");

// The essential details, plus what the page detected automatically.
const reportBody = z.object({
  title: z.string().trim().min(5, "is too short").max(250),
  category: z.string().regex(SLUG, "is not valid"),
  type: docType,
  published: z.iso.date("must be a date"),
  abstract: z.string().trim().max(4000).default(""),
  status: z.enum(["final", "draft"]).default("final"),
  keywords: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
  contents: z
    .array(z.object({ title: z.string().trim().min(1).max(200), page: z.number().int().min(1).nullable() }))
    .max(200)
    .default([]),
});

const createBody = reportBody.extend({ uploadId: z.string().uuid("is not valid") });

function checkDate(published: string): void {
  if (Date.parse(published) > Date.now() + 86_400_000) throw new HttpError(400, "The publication date is in the future.", "invalid_input");
}

async function saveSections(client: { query: (sql: string, params: unknown[]) => Promise<unknown> }, reportId: number, contents: Array<{ title: string; page: number | null }>) {
  await client.query("delete from report_sections where report_id = $1", [reportId]);
  for (const [position, section] of contents.entries()) {
    await client.query("insert into report_sections (report_id, position, title, page) values ($1, $2, $3, $4)", [
      reportId, position, section.title, section.page,
    ]);
  }
}

// Advisory lock id for choosing new report addresses (migrations use
// 7_274_001, news 7_274_002).
const SLUG_LOCK_ID = 7_274_003;

adminRouter.post("/reports", express.json({ limit: "100kb" }), async (req, res) => {
  const parsed = createBody.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new HttpError(400, `${issue?.path.join(".") || "Input"} ${issue?.message ?? "is not valid"}.`, "invalid_input");
  }
  const input = parsed.data;
  checkDate(input.published);

  const client = await adminPool().connect();
  let pdfPath: string | null = null;
  let slug: string;
  try {
    await client.query("begin");
    // A unique address: "title", then "title-2", "title-3"... The lock (held
    // until commit) makes two admins publishing the same title at the same
    // moment take turns, instead of both picking the same address.
    await client.query("select pg_advisory_xact_lock($1)", [SLUG_LOCK_ID]);
    const base = slugFromTitle(input.title);
    const taken = new Set(
      (await client.query<{ slug: string }>("select slug from reports where slug = $1 or slug like $2", [base, `${base}-%`])).rows.map(
        (r) => r.slug,
      ),
    );
    slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    const category = await client.query<{ id: number }>("select id from categories where slug = $1", [input.category]);
    if (!category.rowCount) throw new HttpError(400, "Choose a category.", "invalid_input");
    pdfPath = await publishUpload(input.uploadId, slug);
    const inserted = await client.query<{ id: number }>(
      `insert into reports (slug, title, abstract, author, published_on, category_id, document_type, keywords,
                            pdf_path, status, source)
       values ($1, $2, $3, 'EstenLab', $4, $5, $6, $7, $8, $9, 'admin') returning id`,
      [slug, input.title, input.abstract, input.published, category.rows[0].id, input.type, input.keywords, pdfPath, input.status],
    );
    await saveSections(client, inserted.rows[0].id, input.contents);
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    await removeDocument(pdfPath); // never leave an orphan file behind
    throw error;
  } finally {
    client.release();
  }
  await audit(req, res.locals.admin.id, "report_create", slug);
  res.status(201).json({ slug });
});

// Only reports uploaded here can be changed here; reports from content/
// files are changed by editing their file (or db:seed would undo the edit).
async function uploadedReport(slug: string): Promise<{ id: number; pdf_path: string | null }> {
  const [report] = await adminQuery<{ id: number; pdf_path: string | null; source: string }>(
    "select id, pdf_path, source from reports where slug = $1",
    [slug],
  );
  if (!report) throw new HttpError(404, "Report not found.", "report_not_found");
  if (report.source !== "admin") {
    throw new HttpError(409, "This report comes from the content files. Change it in content/reports/ instead.", "managed_by_files");
  }
  return report;
}

adminRouter.put("/reports/:slug", validate("params", slugParams), express.json({ limit: "100kb" }), async (req, res) => {
  const parsed = reportBody.safeParse(req.body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new HttpError(400, `${issue?.path.join(".") || "Input"} ${issue?.message ?? "is not valid"}.`, "invalid_input");
  }
  const input = parsed.data;
  checkDate(input.published);
  const report = await uploadedReport(res.locals.input.slug);

  const client = await adminPool().connect();
  try {
    await client.query("begin");
    const category = await client.query<{ id: number }>("select id from categories where slug = $1", [input.category]);
    if (!category.rowCount) throw new HttpError(400, "Choose a category.", "invalid_input");
    await client.query(
      `update reports set title = $2, abstract = $3, published_on = $4, category_id = $5, document_type = $6,
         keywords = $7, status = $8 where id = $1`,
      [report.id, input.title, input.abstract, input.published, category.rows[0].id, input.type, input.keywords, input.status],
    );
    await saveSections(client, report.id, input.contents);
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
  await audit(req, res.locals.admin.id, "report_update", res.locals.input.slug);
  res.json({ slug: res.locals.input.slug });
});

adminRouter.delete("/reports/:slug", validate("params", slugParams), async (req, res) => {
  const report = await uploadedReport(res.locals.input.slug);
  await adminQuery("delete from reports where id = $1", [report.id]);
  await removeDocument(report.pdf_path);
  await audit(req, res.locals.admin.id, "report_delete", res.locals.input.slug);
  res.json({ ok: true });
});

// ---- Articles (an uploaded Markdown file and its pictures) ---------------------

adminRouter.use(articleAdminRouter);

export { slugFromTitle };
