// ---------------------------------------------------------------------------
// admin/articleFile.ts - reading an article's Markdown file on the admin page.
//
//   readArticleFile   the header (title, summary, date, type, tags, status)
//                     and the text under it
//   linkPictures      point each picture in the text at the file it was saved
//                     as, matching by file name ("lookup.png"), and list the
//                     pictures the text names that were not uploaded
//
// The file's header looks like:
//   ---
//   title: How to spot a fake M-Pesa message
//   summary: Four quick checks before you trust the SMS.
//   date: 2026-11-21
//   type: tip            (tip or long)
//   tags: scams, sms     (optional)
//   status: draft        (optional)
//   ---
// ---------------------------------------------------------------------------

import type { ArticleInput, ArticlePicture } from "./adminApi";

export function readArticleFile(text: string): Partial<ArticleInput> & { body: string } {
  const clean = (text.charCodeAt(0) === 0xfeff ? text.slice(1) : text).replace(/\r\n?/g, "\n");
  const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(clean);
  if (!match) return { body: clean.trim() };
  const header: Record<string, string> = {};
  for (const line of match[1].split("\n")) {
    const pair = /^([a-z]+):\s*(.*)$/i.exec(line.trim());
    if (pair) header[pair[1].toLowerCase()] = pair[2].trim().replace(/^"(.*)"$/, "$1");
  }
  const type = /^(tip|quick tip)$/i.test(header.type ?? "") ? "tip" : /^(long|long read)$/i.test(header.type ?? "") ? "long" : undefined;
  return {
    title: header.title,
    summary: header.summary,
    date: /^\d{4}-\d{2}-\d{2}$/.test(header.date ?? "") ? header.date : undefined,
    type,
    tags: header.tags ? header.tags.split(",").map((tag) => tag.trim()).filter(Boolean) : undefined,
    status: header.status === "draft" ? "draft" : undefined,
    body: match[2].trim(),
  };
}

// A picture line: ![what it shows](name.png "Caption")
// eslint-disable-next-line security/detect-unsafe-regex -- linear: anchored, and each part matches different characters
const PICTURE_LINE = /^(\s*!\[[^\]]*\]\()([^\s)]+)((?:\s+"[^"]*")?\)\s*)$/;
const SAVED = /^\/article-images\/[a-f0-9]{32}\.(?:webp|jpg|jpeg|png)$/;

// "images/Lookup.PNG" -> "lookup.png"
export const pictureKey = (name: string) => name.split(/[\\/]/).pop()!.toLowerCase();

export function linkPictures(body: string, pictures: Record<string, ArticlePicture>): { body: string; missing: string[]; used: Set<string> } {
  const missing: string[] = [];
  const used = new Set<string>();
  const lines = body.split("\n").map((line) => {
    const match = PICTURE_LINE.exec(line);
    if (!match) return line;
    const src = match[2];
    if (SAVED.test(src)) {
      used.add(src.slice("/article-images/".length));
      return line;
    }
    const picture = pictures[pictureKey(src)];
    if (!picture) {
      missing.push(pictureKey(src));
      return line;
    }
    used.add(picture.file);
    return `${match[1]}/article-images/${picture.file}${match[3]}`;
  });
  return { body: lines.join("\n"), missing: [...new Set(missing)], used };
}
