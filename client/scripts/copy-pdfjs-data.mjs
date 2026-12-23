// ---------------------------------------------------------------------------
// scripts/copy-pdfjs-data.mjs - copy pdf.js's character maps, standard fonts
// and colour profiles into public/pdfjs/, so the reader loads them from our own site
// (v1 kept them in js/vendor/). Runs automatically before `dev` and `build`.
// The copy is generated, so public/pdfjs/ is in .gitignore.
// ---------------------------------------------------------------------------

import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const source = path.join(root, "node_modules", "pdfjs-dist");
const target = path.join(root, "public", "pdfjs");
const version = JSON.parse(readFileSync(path.join(source, "package.json"), "utf8")).version;
const stamp = path.join(target, "VERSION");

// Already copied for this pdf.js version: nothing to do.
if (existsSync(stamp) && readFileSync(stamp, "utf8").trim() === version) process.exit(0);

rmSync(target, { recursive: true, force: true });
mkdirSync(target, { recursive: true });
for (const folder of ["cmaps", "standard_fonts", "iccs"]) {
  cpSync(path.join(source, folder), path.join(target, folder), { recursive: true });
}
writeFileSync(stamp, version + "\n");
console.log(`Copied pdf.js ${version} character maps and fonts to public/pdfjs/`);
