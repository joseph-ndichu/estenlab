// ---------------------------------------------------------------------------
// articles/adminRoutes.ts - managing articles on the admin page
// (mounted inside admin/routes.ts, so every route needs a signed-in admin,
// must come from our own site, and is rate-limited).
//
//   POST   /article-images         one picture (raw body, ?name=) -> { file }
//   POST   /articles/preview       Markdown -> the HTML visitors would see
//   GET    /articles               every article, drafts too
//   GET    /articles/:slug         one article for editing (with its pictures)
//   POST   /articles               save a new article
//   PUT    /articles/:slug         change an article
//   DELETE /articles/:slug         delete an article and its pictures
//
// The admin page sends the Markdown with each picture already pointing at
// the file it was saved as (/article-images/<file>). Here we check that every
// picture the text uses belongs to this article; pictures the text no longer
// uses are deleted.
// ---------------------------------------------------------------------------

import express, { Router } from "express";
import { z } from "zod";
import { adminPool, adminQuery } from "../db.js";
import { HttpError } from "../http/errors.js";
import { validate } from "../http/middleware.js";
import { slugParams } from "../library/schemas.js";
import { audit } from "../admin/session.js";
import { slugFromTitle } from "../admin/slug.js";
import { cleanName, IMAGE_MAX_BYTES, removeImageFiles, saveArticleImage } from "./images.js";
import { PICTURE, PICTURE_LINE, renderMarkdown } from "./markdown.js";
import { readingMinutes } from "./articles.js";

export const articleAdminRouter = Router();

// ---- Pictures -------------------------------------------------------------------

articleAdminRouter.post(
  "/article-images",
  express.raw({ type: ["image/png", "image/jpeg", "image/webp"], limit: IMAGE_MAX_BYTES }),
  async (req, res) => {
    if (!Buffer.isBuffer(req.body) || !req.body.length) throw new HttpError(400, "Choose a picture to upload.", "no_file");
    const saved = await saveArticleImage(req.body, String(req.query.name ?? "picture"));
    await audit(req, res.locals.admin.id, "article_image", saved.name);
    res.status(201).json(saved);
  },
);

// ---- The article ------------------------------------------------------------------

const articleBody = z.object({
  title: z.string().trim().min(3, "is too short").max(160),
  summary: z.string().trim().min(10, "is too short").max(300),
  date: z.iso.date("must be a date"),
  type: z.enum(["tip", "long"]),
  tags: z.array(z.string().trim().min(1).max(40)).max(8).default([]),
  status: z.enum(["final", "draft"]).default("final"),
  body: z.string().min(1, "is empty").max(200_000, "is too long"),
});

function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const parsed = schema.safeParse(value);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new HttpError(400, `${issue?.path.join(".") || "Input"} ${issue?.message ?? "is not valid"}.`, "invalid_input");
  }
  return parsed.data;
}

// The picture files the text uses (only well-formed picture lines count).
export function picturesUsed(markdown: string): string[] {
  const files = new Set<string>();
  for (const line of markdown.split("\n")) {
    const match = PICTURE_LINE.exec(line.trim());
    if (match && PICTURE.test(match[2])) files.add(match[2].slice("/article-images/".length));
  }
  return [...files];
}

function checkDate(date: string): void {
  if (Date.parse(date) > Date.now() + 86_400_000) throw new HttpError(400, "The date is in the future.", "invalid_input");
}

articleAdminRouter.post("/articles/preview", express.json({ limit: "400kb" }), (req, res) => {
  const { body } = parse(z.object({ body: z.string().max(200_000) }), req.body);
  res.json({ html: renderMarkdown(body), minutes: readingMinutes(body) });
});

articleAdminRouter.get("/articles", async (_req, res) => {
  const articles = await adminQuery(
    "select slug, title, type, published_on, status, updated_at from articles order by published_on desc, id desc",
  );
  res.json({ articles });
});

articleAdminRouter.get("/articles/:slug", validate("params", slugParams), async (_req, res) => {
  const [article] = await adminQuery<{ id: number }>(
    "select id, slug, title, summary, body, published_on as date, type, tags, status from articles where slug = $1",
    [res.locals.input.slug],
  );
  if (!article) throw new HttpError(404, "Article not found.", "not_found");
  const images = await adminQuery("select file, name from article_images where article_id = $1 order by id", [article.id]);
  const { id: _id, ...details } = article;
  res.json({ article: details, images });
});

type Client = { query: <R extends Record<string, unknown>>(sql: string, params: unknown[]) => Promise<{ rows: R[] }> };

// Tie the pictures the text uses to the article; return the ones it dropped.
async function attachPictures(client: Client, articleId: number, body: string): Promise<string[]> {
  const used = picturesUsed(body);
  if (used.length) {
    const { rows } = await client.query<{ file: string }>(
      "update article_images set article_id = $1 where file = any($2::text[]) and (article_id is null or article_id = $1) returning file",
      [articleId, used],
    );
    const found = new Set(rows.map((row) => row.file));
    const missing = used.filter((file) => !found.has(file));
    if (missing.length) throw new HttpError(400, "A picture in the text was not uploaded with this article. Add it again.", "missing_picture");
  }
  const { rows } = await client.query<{ file: string }>(
    "delete from article_images where article_id = $1 and not (file = any($2::text[])) returning file",
    [articleId, used],
  );
  return rows.map((row) => row.file);
}

// Advisory lock id for choosing new article addresses (reports use 7_274_003).
const SLUG_LOCK_ID = 7_274_004;

articleAdminRouter.post("/articles", express.json({ limit: "400kb" }), async (req, res) => {
  const input = parse(articleBody, req.body);
  checkDate(input.date);
  const client = await adminPool().connect();
  let slug: string;
  let dropped: string[];
  try {
    await client.query("begin");
    await client.query("select pg_advisory_xact_lock($1)", [SLUG_LOCK_ID]);
    const base = slugFromTitle(input.title, "article");
    const taken = new Set(
      (await client.query<{ slug: string }>("select slug from articles where slug = $1 or slug like $2", [base, `${base}-%`])).rows.map(
        (row) => row.slug,
      ),
    );
    slug = base;
    for (let n = 2; taken.has(slug); n++) slug = `${base}-${n}`;
    const { rows } = await client.query<{ id: number }>(
      `insert into articles (slug, title, summary, body, author, published_on, status, type, tags)
       values ($1, $2, $3, $4, 'EstenLab', $5, $6, $7, $8) returning id`,
      [slug, input.title, input.summary, input.body, input.date, input.status, input.type, input.tags.map(cleanName)],
    );
    dropped = await attachPictures(client as unknown as Client, rows[0].id, input.body);
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
  await removeImageFiles(dropped);
  await audit(req, res.locals.admin.id, "article_create", slug);
  res.status(201).json({ slug });
});

articleAdminRouter.put("/articles/:slug", validate("params", slugParams), express.json({ limit: "400kb" }), async (req, res) => {
  const input = parse(articleBody, req.body);
  checkDate(input.date);
  const client = await adminPool().connect();
  let dropped: string[];
  try {
    await client.query("begin");
    const { rows } = await client.query<{ id: number }>("select id from articles where slug = $1 for update", [res.locals.input.slug]);
    if (!rows[0]) throw new HttpError(404, "Article not found.", "not_found");
    await client.query(
      `update articles set title = $2, summary = $3, body = $4, published_on = $5, status = $6, type = $7, tags = $8,
         updated_at = now() where id = $1`,
      [rows[0].id, input.title, input.summary, input.body, input.date, input.status, input.type, input.tags.map(cleanName)],
    );
    dropped = await attachPictures(client as unknown as Client, rows[0].id, input.body);
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
  await removeImageFiles(dropped);
  await audit(req, res.locals.admin.id, "article_update", res.locals.input.slug);
  res.json({ slug: res.locals.input.slug });
});

articleAdminRouter.delete("/articles/:slug", validate("params", slugParams), async (req, res) => {
  const files = await adminQuery<{ file: string }>(
    "select i.file from article_images i join articles a on a.id = i.article_id where a.slug = $1",
    [res.locals.input.slug],
  );
  const removed = await adminQuery("delete from articles where slug = $1 returning id", [res.locals.input.slug]);
  if (!removed.length) throw new HttpError(404, "Article not found.", "not_found");
  await removeImageFiles(files.map((row) => row.file));
  await audit(req, res.locals.admin.id, "article_delete", res.locals.input.slug);
  res.json({ ok: true });
});
