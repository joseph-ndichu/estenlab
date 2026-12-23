// ---------------------------------------------------------------------------
// admin/storage.ts - report PDFs and article pictures in R2.
// Ported from server/src/admin/uploads.ts and articles/images.ts.
//
// Differences from the VPS version, and why:
//   - the deep PDF active-content scan (JavaScript, launch actions,
//     embedded files, hidden object streams) runs in the ADMIN'S BROWSER
//     before the upload (client/src/admin/pdfCheck.ts): the Workers runtime
//     has no zlib, and the free plan's 10 ms CPU budget cannot scan a whole
//     document. Here we do the bounded checks: a real %PDF header, an
//     %%EOF trailer, and the size limit. The server never parses a PDF,
//     so the server-side risk the VPS check guarded against does not exist.
//   - pictures are not re-encoded with sharp (native code, unavailable).
//     The admin's browser re-encodes them before upload (upright, at most
//     1200 px, WebP when the browser can, JPEG otherwise), which also drops
//     camera data and GPS location. Here we check the bytes and store them
//     under their real extension.
// ---------------------------------------------------------------------------

import type { Env } from "../types.js";

export const UPLOAD_MAX_MB = 25;
const PDF_MAX_BYTES = UPLOAD_MAX_MB * 1024 * 1024;
export const IMAGE_MAX_BYTES = 10 * 1024 * 1024;

const UUID = /^[0-9a-f-]{36}$/;
const DOCUMENT_FILE = /^[a-z0-9-]+\.pdf$/;
export const IMAGE_FILE = /^[a-f0-9]{32}\.(?:webp|jpg|png)$/;

// ---- PDFs -------------------------------------------------------------------

// Bounded checks only (see the header comment). Returns why the file is not
// an acceptable PDF, or null when it is.
export function pdfSizeProblem(bytes: Uint8Array): string | null {
  if (bytes.length < 64 || bytes.length > PDF_MAX_BYTES) return "This file is not a PDF.";
  const latin1 = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (latin1(0, 5) !== "%PDF-") return "This file is not a PDF.";
  if (!latin1(Math.max(0, bytes.length - 2048), bytes.length).includes("%%EOF")) {
    return "This PDF looks incomplete. Please export it again.";
  }
  return null;
}

// A private object under a random name until the admin publishes the report
// (pending files are never served). Uploaded files older than a day are
// swept on the next upload.
export async function savePendingPdf(env: Env, bytes: Uint8Array): Promise<string> {
  const id = crypto.randomUUID();
  await env.MEDIA.put(`pending/${id}.pdf`, bytes);
  await env.DB.prepare("insert into admin_uploads (id, kind, size) values (?1, 'pdf', ?2)")
    .bind(id, bytes.length)
    .run();
  await sweepPending(env);
  return id;
}

async function sweepPending(env: Env): Promise<void> {
  const cutoff = new Date(Date.now() - 24 * 3_600_000).toISOString().replace(/\.\d{3}Z$/, "Z");
  const expired = await env.DB.prepare("delete from admin_uploads where created_at < ?1 returning id")
    .bind(cutoff)
    .all<{ id: string }>();
  for (const row of expired.results ?? []) await env.MEDIA.delete(`pending/${row.id}.pdf`);
}

// Move a pending upload into the public documents folder; returns its web path.
export async function publishPdf(env: Env, uploadId: string, slug: string): Promise<string> {
  if (!UUID.test(uploadId)) throw new Error("bad upload id");
  const object = await env.MEDIA.get(`pending/${uploadId}.pdf`);
  if (!object) throw new Error("expired upload");
  // A random suffix: replacing a report's PDF never reuses an old address.
  const suffix = [...crypto.getRandomValues(new Uint8Array(3))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const name = `${slug.slice(0, 80)}-${suffix}.pdf`;
  const bytes = await object.arrayBuffer();
  await env.MEDIA.put(`documents/${name}`, bytes);
  await env.MEDIA.delete(`pending/${uploadId}.pdf`);
  await env.DB.prepare("delete from admin_uploads where id = ?1").bind(uploadId).run();
  return `/documents/${name}`;
}

// Delete an uploaded document's file (only files in our documents folder).
export async function deleteDocument(env: Env, pdfPath: string | null): Promise<void> {
  const name = pdfPath?.replace(/^\/documents\//, "") ?? "";
  if (!DOCUMENT_FILE.test(name)) return;
  await env.MEDIA.delete(`documents/${name}`);
}

// ---- Article pictures ----------------------------------------------------------

const IMAGE_TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;
type ImageKind = keyof typeof IMAGE_TYPES;

// Identify an image by its first bytes ("magic numbers"), not by its label.
function sniffImage(bytes: Uint8Array): ImageKind | null {
  if (bytes.length < 16) return null;
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpg";
  if ([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((byte, index) => bytes[index] === byte)) return "png";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
}

// The uploaded name, cleaned for showing ("diagram 1.png").
export function cleanName(name: string): string {
  return name.replace(/[^\p{L}\p{N} ._()-]/gu, "").trim().slice(0, 120) || "picture";
}

// Store a (browser-re-encoded) picture under its real extension, and record
// it in article_images, not yet tied to an article.
export async function saveImage(env: Env, bytes: Uint8Array, name: string): Promise<{ file: string; name: string }> {
  const kind = sniffImage(bytes);
  if (!kind) return { file: "", name: "" };
  const hex = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, "0")).join("");
  const file = `${hex}.${kind}`;
  await env.MEDIA.put(`article-images/${file}`, bytes);
  const shown = cleanName(name);
  await env.DB.prepare("insert into article_images (file, name) values (?1, ?2)").bind(file, shown).run();
  return { file, name: shown };
}

export async function deleteImages(env: Env, files: string[]): Promise<void> {
  for (const file of files) {
    if (!IMAGE_FILE.test(file)) continue;
    await env.MEDIA.delete(`article-images/${file}`);
    await env.DB.prepare("delete from article_images where file = ?1").bind(file).run();
  }
}

// Pictures uploaded but never saved with an article (the admin gave up) are
// swept on the next picture upload.
export async function sweepOrphanImages(env: Env): Promise<void> {
  const cutoff = new Date(Date.now() - 24 * 3_600_000).toISOString().replace(/\.\d{3}Z$/, "Z");
  const rows = await env.DB.prepare("delete from article_images where article_id is null and created_at < ?1 returning file")
    .bind(cutoff)
    .all<{ file: string }>();
  for (const row of rows.results ?? []) await env.MEDIA.delete(`article-images/${row.file}`);
}
