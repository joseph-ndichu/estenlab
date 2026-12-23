// ---------------------------------------------------------------------------
// news/routes.ts - serve our own stored headlines and pictures.
//
//   GET /api/news                      every recent story (all desks)
//   GET /api/news?desk=kenya           one desk: cyber, tech or kenya
//   GET /api/news/image/<fingerprint>  a verified picture from our store
//
// The browser never contacts a news website for data or pictures. This
// route only reads the news_items table and the picture folder.
// ---------------------------------------------------------------------------

import { createReadStream } from "node:fs";
import { Router } from "express";
import { z } from "zod";
import { newsRules } from "../../../shared/site.js";
import { query } from "../db.js";
import { HttpError } from "../http/errors.js";
import { rateLimit, validate } from "../http/middleware.js";
import { findImage, storedImages } from "./images.js";

export const newsRouter = Router();

const newsQuerySchema = z.object({
  desk: z.enum(["cyber", "tech", "kenya"]).optional(),
  limit: z.coerce.number().int().min(1).max(700).default(700),
});

const imageParams = z.object({ fingerprint: z.string().regex(/^[a-f0-9]{32}$/, "is not valid") });

type NewsRow = {
  fingerprint: string;
  title: string;
  url: string;
  source: string;
  desk: "cyber" | "tech";
  region: "global" | "Kenya";
  published_at: string;
  has_image: boolean;
};

newsRouter.get("/news", rateLimit(60), validate("query", newsQuerySchema), async (_req, res) => {
  const { desk, limit } = res.locals.input as z.infer<typeof newsQuerySchema>;
  // "kenya" is a region (Kenyan stories from both desks), not a desk column.
  const deskFilter = desk && desk !== "kenya" ? desk : null;
  const regionFilter = desk === "kenya" ? "Kenya" : null;

  const rows = await query<NewsRow>(
    `select fingerprint, title, url, source, desk, region,
            to_char(published_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as published_at,
            image_file is not null as has_image
       from news_items
      where ($1::text is null or desk = $1)
        and ($2::text is null or region = $2)
        and published_at > now() - make_interval(days => $3)
        and published_at < now() + interval '5 minutes'
      order by published_at desc
      limit $4`,
    [deskFilter, regionFilter, newsRules.recentDays, limit],
  );
  const checked = await query<{ checked_at: string | null }>(
    `select to_char(max(last_success_at) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as checked_at from news_sources`,
  );

  const pictures = await storedImages();

  res.setHeader("Cache-Control", "no-cache");
  res.json({
    checkedAt: checked[0]?.checked_at ?? null,
    items: rows.map((row) => ({
      id: row.fingerprint,
      title: row.title,
      url: row.url,
      source: row.source,
      desk: row.desk,
      region: row.region,
      publishedAt: row.published_at,
      // Our own verified copy only - never the publisher's address.
      // (only when the file is really on disk)
      image: row.has_image && pictures.has(row.fingerprint) ? `/api/news/image/${row.fingerprint}` : null,
    })),
  });
});

newsRouter.get("/news/image/:fingerprint", rateLimit(300), validate("params", imageParams), async (_req, res) => {
  const found = await findImage(res.locals.input.fingerprint);
  if (!found) throw new HttpError(404, "Picture not found", "image_not_found");
  res.setHeader("Content-Type", found.type);
  res.setHeader("Cache-Control", "public, max-age=604800, immutable");
  // Even a malicious file could not run anything from here.
  res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
  await new Promise<void>((resolve, reject) => {
    const stream = createReadStream(found.file);
    stream.on("error", (error) => {
      res.destroy(); // headers are already sent: just close the connection
      reject(error);
    });
    stream.on("end", resolve);
    stream.pipe(res);
  });
});
