// ---------------------------------------------------------------------------
// admin/pdfCheck.ts - the deep PDF check, run in the admin's browser before
// the upload. Ported from server/src/admin/uploads.ts.
//
// Why here: the Workers runtime has no zlib and the free plan's 10 ms CPU
// budget cannot scan a whole document, while the browser's CPU is free. The
// server still checks the size, a real %PDF header and the %%EOF trailer
// (worker/src/admin/storage.ts), and it never parses a PDF, so the
// server-side risk the VPS check guarded against does not exist there.
// ---------------------------------------------------------------------------

// The active-content names we refuse, matched after #xx escapes are decoded.
const ACTIVE = /\/(?:JavaScript|JS|Launch|EmbeddedFiles?|RichMedia)(?![A-Za-z0-9])/;
const ACTIVE_MESSAGE =
  "This PDF contains scripts, launch actions or embedded files. Please export a plain PDF (e.g. Save as PDF from Word).";
// Most unpacked object-stream data we read per upload before giving up.
const MAX_UNPACKED = 64 * 1024 * 1024;

const latin1 = new TextDecoder("latin1");

// PDF names may spell any byte as #xx (/J#61vaScript is /JavaScript).
function decodeNames(text: string): string {
  return text.replace(/\/[^\s/[\]<>(){}%]+/g, (name) =>
    name.replace(/#([0-9A-Fa-f]{2})/g, (_match, hex: string) => String.fromCharCode(parseInt(hex, 16))),
  );
}

// Inflate with tolerance for a truncated tail (the Z_SYNC_FLUSH behaviour
// the server version used). Returns null when nothing could be read.
async function inflate(data: Uint8Array<ArrayBuffer>, budget: number): Promise<Uint8Array | null> {
  const stream = new DecompressionStream("deflate");
  const chunks: Uint8Array[] = [];
  let total = 0;
  const read = (async () => {
    const reader = stream.readable.getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (value) {
          chunks.push(value);
          total += value.length;
          if (total > budget) return null;
        }
        if (done) break;
      }
    } catch {
      /* a truncated tail still yields its decoded prefix */
    }
    return total ? concat(chunks, total) : null;
  })();
  const writer = stream.writable.getWriter();
  void writer.write(data).catch(() => {});
  void writer.close().catch(() => {});
  return read;
}

function concat(chunks: Uint8Array[], total: number): Uint8Array {
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.length;
  }
  return out;
}

// Compressed object streams (/Type /ObjStm) hold whole dictionaries, so an
// action can hide inside one. Yields each one's unpacked text, or null when
// it cannot be unpacked (then we cannot check it, so the file is refused).
async function* objectStreams(bytes: Uint8Array<ArrayBuffer>, text: string): AsyncGenerator<string | null> {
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
    if (!/\/Filter\s*(?:\[\s*)?\/FlateDecode(?![A-Za-z0-9])/.test(dict) || /\/DecodeParms/.test(dict)) {
      yield null;
      continue;
    }
    const unpacked = await inflate(bytes.subarray(dataStart, dataEnd), Math.max(budget, 1));
    if (unpacked === null) {
      yield null;
      continue;
    }
    budget -= unpacked.length;
    yield latin1.decode(unpacked);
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
function structureOnly(text: string): string {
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
export async function pdfProblem(bytes: Uint8Array<ArrayBuffer>): Promise<string | null> {
  if (bytes.length < 64 || latin1.decode(bytes.subarray(0, 5)) !== "%PDF-") return "This file is not a PDF.";
  if (!latin1.decode(bytes.subarray(-2048)).includes("%%EOF")) return "This PDF looks incomplete. Please export it again.";
  const text = latin1.decode(bytes);
  if (ACTIVE.test(decodeNames(structureOnly(text)))) return ACTIVE_MESSAGE;
  for await (const unpacked of objectStreams(bytes, text)) {
    if (unpacked === null) return "Part of this PDF could not be checked. Please export it again (e.g. Save as PDF from Word).";
    if (ACTIVE.test(decodeNames(unpacked))) return ACTIVE_MESSAGE;
  }
  return null;
}
