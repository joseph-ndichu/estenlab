// ---------------------------------------------------------------------------
// news/images.ts - verified, locally stored headline pictures.
//
// v1's rule: show only the article's own photograph, never hot-link the
// publisher and never substitute a stock picture. So the news job downloads
// each picture (through safeFetch: allowlisted hosts, size and time limits),
// checks the first bytes really are a raster image (JPEG, PNG, WebP, GIF or
// AVIF - never SVG or HTML), then RE-ENCODES it (optimisePicture): at most
// 800 px wide, as WebP. That makes a 1.3 MB original about 60 KB, and the
// re-encoding also drops anything hidden in the original file (metadata,
// trailing data). It is saved as <fingerprint>.webp, and visitors load it
// from /api/news/image/<fingerprint> on our origin.
// ---------------------------------------------------------------------------

import { mkdir, readdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { config } from "../config.js";
import { safeFetch } from "./safeFetch.js";
import { newsLimits, type Publisher } from "./sources.js";

export const IMAGE_TYPES = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
} as const;

export type ImageExtension = keyof typeof IMAGE_TYPES;

// Identify an image by its first bytes ("magic numbers"), not by its label.
export function sniffImage(bytes: Uint8Array): ImageExtension | null {
  if (bytes.length < 16) return null;
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if ([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, index) => bytes[index] === byte)) return "png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  if (/^GIF8[79]a$/.test(ascii(0, 6))) return "gif";
  if (ascii(4, 8) === "ftyp" && /avif|avis/.test(ascii(8, 12))) return "avif";
  return null;
}

const FINGERPRINT = /^[a-f0-9]{32}$/;

// The news cards are about 370 px wide (740 px on sharp phone screens).
export const PICTURE_WIDTH = 800;
const PICTURE_QUALITY = 72;
// Refuse "decompression bombs": a small file that unpacks into a huge image.
const MAX_INPUT_PIXELS = 40_000_000;

// A downloaded picture, re-encoded for the cards: turned upright (from its
// camera data), at most PICTURE_WIDTH wide, WebP, no metadata. An animated
// GIF keeps its first frame. Returns null if the file cannot be read.
export async function optimisePicture(bytes: Buffer): Promise<Buffer | null> {
  try {
    return await sharp(bytes, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" })
      .rotate()
      .resize({ width: PICTURE_WIDTH, withoutEnlargement: true })
      .webp({ quality: PICTURE_QUALITY, effort: 4 })
      .toBuffer();
  } catch {
    return null;
  }
}

// Already in the card format (so it is not re-encoded again)?
export async function isOptimised(file: string): Promise<boolean> {
  try {
    const { format, width } = await sharp(file, { limitInputPixels: MAX_INPUT_PIXELS }).metadata();
    return format === "webp" && (width ?? Infinity) <= PICTURE_WIDTH;
  } catch {
    return false;
  }
}

// Write a file safely: to a temporary name first, then rename, so a
// half-written picture is never served.
async function saveFile(directory: string, name: string, bytes: Buffer): Promise<void> {
  await mkdir(directory, { recursive: true });
  const temporary = path.join(directory, `.${name}.${process.pid}.tmp`);
  await writeFile(temporary, bytes, { mode: 0o644 });
  await rename(temporary, path.join(directory, name));
}

// Download, verify and store one picture. Returns the file name, or null if
// the picture broke any rule (the headline is then shown without one).
export async function storeImage(
  fingerprint: string,
  imageUrl: string,
  publisher: Publisher,
  directory = config.news.imageDir,
): Promise<string | null> {
  if (!FINGERPRINT.test(fingerprint)) return null;
  try {
    const { body, contentType } = await safeFetch(imageUrl, publisher.imageHosts, {
      timeoutMs: newsLimits.imageTimeoutMs,
      maxBytes: newsLimits.imageBytes,
      accept: "image/avif,image/webp,image/png,image/jpeg,image/gif",
    });
    const extension = sniffImage(body);
    if (!extension) return null;
    // If the server labels it, the label must be an image too.
    if (contentType && !/^(image\/|application\/octet-stream|binary\/octet-stream)/i.test(contentType)) return null;

    const optimised = await optimisePicture(body);
    if (!optimised) return null;
    const name = `${fingerprint}.webp`;
    await saveFile(directory, name, optimised);
    return name;
  } catch {
    return null;
  }
}

// The stored picture for a fingerprint, if there is one.
export async function findImage(
  fingerprint: string,
  directory = config.news.imageDir,
): Promise<{ file: string; type: string } | null> {
  if (!FINGERPRINT.test(fingerprint)) return null;
  for (const extension of Object.keys(IMAGE_TYPES) as ImageExtension[]) {
    const file = path.join(directory, `${fingerprint}.${extension}`);
    try {
      if ((await stat(file)).isFile()) return { file, type: IMAGE_TYPES[extension] };
    } catch {
      /* try the next extension */
    }
  }
  return null;
}

// The fingerprints of the pictures actually on disk. The headline list
// promises a picture only when its file is really there (a database row can
// outlive its file, e.g. when a second copy of the site shares the database
// and tidies its own folder). Read at most every 30 seconds.
let onDisk: { at: number; names: Set<string>; directory: string } | null = null;
export async function storedImages(directory = config.news.imageDir, fresh = false): Promise<Set<string>> {
  if (!fresh && onDisk && onDisk.directory === directory && Date.now() - onDisk.at < 30_000) return onDisk.names;
  let names: string[] = [];
  try {
    names = await readdir(directory);
  } catch {
    /* No folder yet: no pictures. */
  }
  const set = new Set(names.map((name) => name.split(".")[0]).filter((name) => FINGERPRINT.test(name)));
  onDisk = { at: Date.now(), names: set, directory };
  return set;
}

// Delete pictures no stored headline uses any more. Files younger than an
// hour are left alone, so a picture being saved right now is never removed.
export async function removeUnusedImages(keep: Set<string>, directory = config.news.imageDir): Promise<number> {
  let names: string[];
  try {
    names = await readdir(directory);
  } catch {
    return 0;
  }
  const cutoff = Date.now() - 60 * 60_000;
  let removed = 0;
  for (const name of names) {
    // eslint-disable-next-line security/detect-unsafe-regex -- linear: fixed-length name, optional suffix
    if (keep.has(name) || !/^\.?[a-f0-9]{32}\.(jpg|png|webp|gif|avif)(\.\d+\.tmp)?$/.test(name)) continue;
    const file = path.join(directory, name);
    try {
      if ((await stat(file)).mtimeMs < cutoff) {
        await unlink(file);
        removed += 1;
      }
    } catch {
      /* already gone */
    }
  }
  return removed;
}

// Pictures stored before re-encoding existed (or by an older version) are
// converted a few at a time by the news job. Returns the new file name, or
// null when there was nothing to do or the file could not be converted.
export async function optimiseStored(name: string, directory = config.news.imageDir): Promise<string | null> {
  const fingerprint = name.split(".")[0];
  if (!FINGERPRINT.test(fingerprint)) return null;
  const file = path.join(directory, name);
  if (await isOptimised(file)) return null;
  try {
    const optimised = await optimisePicture(await readFile(file));
    if (!optimised) return null;
    const next = `${fingerprint}.webp`;
    await saveFile(directory, next, optimised);
    if (next !== name) await unlink(file).catch(() => {});
    return next;
  } catch {
    return null;
  }
}
