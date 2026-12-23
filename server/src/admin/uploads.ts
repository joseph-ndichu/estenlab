// ---------------------------------------------------------------------------
// admin/uploads.ts - receiving, checking and storing report PDFs.
//
//   1. an upload is checked: it must really be a PDF (its first bytes, not
//      its name), complete, within the size limit, and free of the active
//      content PDFs can carry (JavaScript, launch actions, embedded files),
//      including inside compressed object streams and #xx-escaped names
//   2. it waits in a private "pending" folder under a random name until the
//      admin publishes the report (pending files are never served)
//   3. on publish it moves to the documents folder as <slug>-<random>.pdf,
//      served at /documents/<file>
// Pending uploads older than a day are deleted automatically.
// ---------------------------------------------------------------------------

import { randomBytes, randomUUID } from "node:crypto";
import { mkdir, readdir, rename, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { constants as zlibConstants, inflateSync } from "node:zlib";
import { config } from "../config.js";
import { HttpError } from "../http/errors.js";

export const pendingDir = path.join(path.dirname(config.documentsDir), "pending-uploads");
const UPLOAD_ID = /^[0-9a-f-]{36}$/;
const DOCUMENT_FILE = /^[a-z0-9-]+\.pdf$/;

// The active-content names we refuse, matched after #xx escapes are decoded.
const ACTIVE = /\/(?:JavaScript|JS|Launch|EmbeddedFiles?|RichMedia)(?![A-Za-z0-9])/;
const ACTIVE_MESSAGE =
  "This PDF contains scripts, launch actions or embedded files. Please export a plain PDF (e.g. Save as PDF from Word).";
// Most unpacked object-stream data we read per upload before giving up.
const MAX_UNPACKED = 64 * 1024 * 1024;

// PDF names may spell any byte as #xx (/J#61vaScript is /JavaScript).
function decodeNames(text: string): string {
  return text.replace(/\/[^\s/[\]<>(){}%]+/g, (name) =>
    name.replace(/#([0-9A-Fa-f]{2})/g, (_m, hex: string) => String.fromCharCode(parseInt(hex, 16))),
  );
}

// Compressed object streams (/Type /ObjStm) hold whole dictionaries, so an
// action can hide inside one. Yields each one's unpacked text, or null when it
// cannot be unpacked (then we cannot check it, so the file is refused).
function* objectStreams(bytes: Buffer, text: string): Generator<string | null> {
  let budget = MAX_UNPACKED;
  const keyword = /\bstream(?:\r\n|\n|\r)/g;
  for (let match = keyword.exec(text); match; match = keyword.exec(text)) {
    const dictStart = text.lastIndexOf("obj", match.index);
    const dict = decodeNames(text.slice(Math.max(dictStart, match.index - 4096), match.index));
    const dataStart = match.index + match[0].length;
    const dataEnd = text.indexOf("endstream", dataStart);
    if (dataEnd < 0) return;
    keyword.lastIndex = dataEnd;
    if (!/\/Type\s*\/ObjStm(?![A-Za-z0-9])/.test(dict)) continue;
    // eslint-disable-next-line security/detect-unsafe-regex -- linear: no nested repetition
    if (!/\/Filter\s*(?:\[\s*)?\/FlateDecode(?![A-Za-z0-9])/.test(dict) || /\/DecodeParms/.test(dict)) {
      yield null;
      continue;
    }
    try {
      const unpacked = inflateSync(bytes.subarray(dataStart, dataEnd), {
        maxOutputLength: Math.max(budget, 1),
        finishFlush: zlibConstants.Z_SYNC_FLUSH,
      });
      budget -= unpacked.length;
      yield unpacked.toString("latin1");
    } catch {
      yield null;
    }
    if (budget <= 0) return yield null;
  }
}

// The PDF's structure without the contents of its streams (compressed
// pictures, fonts, page drawings). Active features are switched on only in
// the structure (dictionaries), never inside stream data - and random
// compressed bytes can spell "/JS" by chance, which made genuine reports
// fail the check. Each stream is cut at whichever comes FIRST, its declared
// /Length or the "endstream" marker, so a false length can only make the
// check read more of the file, never less.
export function structureOnly(text: string): string {
  const keyword = /\bstream(?:\r\n|\n|\r)/g;
  let out = "";
  let from = 0;
  for (let match = keyword.exec(text); match; match = keyword.exec(text)) {
    const dataStart = match.index + match[0].length;
    const marker = text.indexOf("endstream", dataStart);
    if (marker < 0) break;
    const dict = text.slice(Math.max(0, match.index - 4096), match.index);
    const declared = /\/Length\s+(\d{1,10})(?!\d)(?!\s+\d+\s+R)/.exec(dict.slice(dict.lastIndexOf("<<")));
    const dataEnd = declared ? Math.min(marker, dataStart + Number(declared[1])) : marker;
    out += text.slice(from, dataStart);
    from = dataEnd;
    keyword.lastIndex = marker;
  }
  return out + text.slice(from);
}

// Why a file is not an acceptable PDF, or null when it is.
export function pdfProblem(bytes: Buffer): string | null {
  if (bytes.length < 64 || bytes.subarray(0, 5).toString("latin1") !== "%PDF-") return "This file is not a PDF.";
  if (!bytes.subarray(-2048).toString("latin1").includes("%%EOF")) return "This PDF looks incomplete. Please export it again.";
  const text = bytes.toString("latin1");
  if (ACTIVE.test(decodeNames(structureOnly(text)))) return ACTIVE_MESSAGE;
  for (const unpacked of objectStreams(bytes, text)) {
    if (unpacked === null) return "Part of this PDF could not be checked. Please export it again (e.g. Save as PDF from Word).";
    if (ACTIVE.test(decodeNames(unpacked))) return ACTIVE_MESSAGE;
  }
  return null;
}

export async function savePendingUpload(bytes: Buffer): Promise<string> {
  const problem = pdfProblem(bytes);
  if (problem) throw new HttpError(400, problem, "bad_pdf");
  await mkdir(pendingDir, { recursive: true });
  await removeOldPending();
  const id = randomUUID();
  await writeFile(path.join(pendingDir, `${id}.pdf`), bytes, { mode: 0o600 });
  return id;
}

// Move a pending upload into the public documents folder; returns its web path.
export async function publishUpload(uploadId: string, slug: string): Promise<string> {
  if (!UPLOAD_ID.test(uploadId)) throw new HttpError(400, "Unknown upload. Please upload the PDF again.", "bad_upload");
  const from = path.join(pendingDir, `${uploadId}.pdf`);
  try {
    await stat(from);
  } catch {
    throw new HttpError(400, "That upload has expired. Please upload the PDF again.", "bad_upload");
  }
  await mkdir(config.documentsDir, { recursive: true });
  // A random suffix: replacing a report's PDF never reuses an old address.
  const name = `${slug.slice(0, 80)}-${randomBytes(3).toString("hex")}.pdf`;
  await rename(from, path.join(config.documentsDir, name));
  return `/documents/${name}`;
}

// Delete an uploaded document's file (only files in our documents folder).
export async function removeDocument(pdfPath: string | null): Promise<void> {
  const name = pdfPath?.replace(/^\/documents\//, "") ?? "";
  if (!DOCUMENT_FILE.test(name)) return;
  await unlink(path.join(config.documentsDir, name)).catch(() => {});
}

async function removeOldPending(): Promise<void> {
  const cutoff = Date.now() - 24 * 3600_000;
  for (const name of await readdir(pendingDir).catch(() => [] as string[])) {
    const file = path.join(pendingDir, name);
    const info = await stat(file).catch(() => null);
    if (info && info.mtimeMs < cutoff) await unlink(file).catch(() => {});
  }
}
