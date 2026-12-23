// ---------------------------------------------------------------------------
// scripts/optimise-assets.ts - keep the site's own photos light.
//
//   npm run assets:optimise        (in server/, after adding or changing photos)
//
// For every photo in client/public/assets/practice/:
//   * re-encodes it (WebP quality 72, JPEG quality 76 with mozjpeg) when that
//     saves at least 15% - the difference is not visible on screen
//   * makes a "-medium.webp" (at most 640 px wide) next to each full-size
//     photo, so phones with sharp screens do not need the 960 px version
// Safe to run again: files that are already light are left alone.
// ---------------------------------------------------------------------------

import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const DIR = path.resolve("../client/public/assets/practice");
const MEDIUM_WIDTH = 640;
const MIN_SAVING = 0.15;

let changed = 0;
for (const name of readdirSync(DIR).sort()) {
  if (!/^[a-z0-9-]+\.(webp|jpg)$/.test(name) || name.endsWith("-medium.webp")) continue;
  const file = path.join(DIR, name);
  const before = statSync(file).size;
  const input = readFileSync(file);

  // 1. Re-encode when it is clearly worth it.
  const smaller = name.endsWith(".webp")
    ? await sharp(input).webp({ quality: 72, effort: 6 }).toBuffer()
    : await sharp(input).jpeg({ quality: 76, mozjpeg: true, progressive: true }).toBuffer();
  if (smaller.length <= before * (1 - MIN_SAVING)) {
    writeFileSync(file, smaller);
    console.log(`${name}: ${Math.round(before / 1024)} KB -> ${Math.round(smaller.length / 1024)} KB`);
    changed += 1;
  }

  // 2. A medium size for each full-size WebP (not for the small ones).
  const medium = path.join(DIR, name.replace(/\.webp$/, "-medium.webp"));
  if (name.endsWith(".webp") && !name.endsWith("-small.webp") && !existsSync(medium)) {
    const bytes = await sharp(input)
      .resize({ width: MEDIUM_WIDTH, withoutEnlargement: true })
      .webp({ quality: 72, effort: 6 })
      .toBuffer();
    writeFileSync(medium, bytes);
    console.log(`${path.basename(medium)}: ${Math.round(bytes.length / 1024)} KB`);
    changed += 1;
  }
}
console.log(changed ? `Done: ${changed} files written.` : "Nothing to do: every photo is already light.");
