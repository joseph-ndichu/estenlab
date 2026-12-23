// ---------------------------------------------------------------------------
// articles/images.ts - the pictures that go with articles.
//
// An admin uploads each picture with the article's Markdown file. Here it is:
//   1. checked by its first bytes: a real JPEG, PNG or WebP (never SVG/HTML)
//   2. re-encoded: turned upright, at most 1200 px wide, WebP, quality 82.
//      Re-encoding also drops anything hidden in the file, such as camera
//      details and GPS location, and refuses "decompression bombs"
//   3. saved under a random name, data/article-images/<32 letters>.webp,
//      and recorded in article_images (not yet tied to an article)
// Visitors load it from /article-images/<file> on our own site. Pictures
// never tied to an article are deleted after a day.
// ---------------------------------------------------------------------------

import { randomBytes } from "node:crypto";
import { mkdir, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { config } from "../config.js";
import { adminQuery } from "../db.js";
import { HttpError } from "../http/errors.js";
import { sniffImage } from "../news/images.js";

const WIDTH = 1200;
const QUALITY = 82;
const MAX_INPUT_PIXELS = 40_000_000;
export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;
export const IMAGE_FILE = /^[a-f0-9]{32}\.webp$/;

// The uploaded name, cleaned for showing ("diagram 1.png").
export function cleanName(name: string): string {
  return name.replace(/[^\p{L}\p{N} ._()-]/gu, "").trim().slice(0, 120);
}

export async function saveArticleImage(bytes: Buffer, name: string): Promise<{ file: string; name: string }> {
  const kind = sniffImage(bytes);
  if (kind !== "jpg" && kind !== "png" && kind !== "webp") {
    throw new HttpError(400, `"${cleanName(name)}" is not a JPEG, PNG or WebP picture.`, "bad_image");
  }
  let webp: Buffer;
  try {
    webp = await sharp(bytes, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" })
      .rotate()
      .resize({ width: WIDTH, withoutEnlargement: true })
      .webp({ quality: QUALITY, effort: 5 })
      .toBuffer();
  } catch {
    throw new HttpError(400, `"${cleanName(name)}" could not be read as a picture.`, "bad_image");
  }
  const file = `${randomBytes(16).toString("hex")}.webp`;
  await mkdir(config.articleImageDir, { recursive: true });
  // Write to a temporary name first, so a half-written picture is never served.
  const target = path.join(config.articleImageDir, file);
  await writeFile(`${target}.tmp`, webp, { mode: 0o640 });
  await rename(`${target}.tmp`, target);
  const shown = cleanName(name) || "picture";
  await adminQuery("insert into article_images (file, name) values ($1, $2)", [file, shown]);
  await removeOrphans();
  return { file, name: shown };
}

export async function removeImageFiles(files: string[]): Promise<void> {
  for (const file of files) {
    if (!IMAGE_FILE.test(file)) continue;
    await unlink(path.join(config.articleImageDir, file)).catch(() => {});
  }
}

// Pictures uploaded but never saved with an article (the admin gave up).
async function removeOrphans(): Promise<void> {
  const rows = await adminQuery<{ file: string }>(
    "delete from article_images where article_id is null and created_at < now() - interval '1 day' returning file",
  );
  await removeImageFiles(rows.map((row) => row.file));
}
