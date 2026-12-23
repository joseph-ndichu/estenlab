// Page <head> tags for search engines and link previews. Same output as
// server/src/seo/render.ts, without the Node-only parts.

import { structuredData, type PageMeta } from "../../shared/seo.js";
import { site } from "../../shared/site.js";

const START = "<!--seo:start-->";
const END = "<!--seo:end-->";

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export function renderHead(meta: PageMeta, base: string): string {
  const image = `${site.name} | cybersecurity research and consulting`;
  const tags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="description" content="${escapeHtml(meta.description)}">`,
    `<meta name="author" content="${escapeHtml(site.name)}">`,
    `<meta name="robots" content="${escapeHtml(meta.robots)}">`,
    `<meta property="og:type" content="website">`,
    `<meta property="og:site_name" content="${escapeHtml(site.name)}">`,
    `<meta property="og:locale" content="${site.locale}">`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}">`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="${escapeHtml(image)}">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}">`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}">`,
    `<meta name="twitter:image:alt" content="${escapeHtml(image)}">`,
  ];
  if (base) {
    const canonical = new URL(meta.path.replace(/^\//, ""), base).href;
    const cover = new URL("assets/social-cover-estenlab.png", base).href;
    tags.push(
      `<link rel="canonical" href="${escapeHtml(canonical)}">`,
      `<meta property="og:url" content="${escapeHtml(canonical)}">`,
      `<meta property="og:image" content="${escapeHtml(cover)}">`,
      `<meta name="twitter:image" content="${escapeHtml(cover)}">`,
    );
  }
  const json = JSON.stringify(structuredData(meta, base)).replace(/</g, "\\u003c");
  tags.push(`<script type="application/ld+json" id="site-structured-data">${json}</script>`);
  return tags.join("\n    ");
}

export function injectHead(html: string, head: string): string {
  const start = html.indexOf(START);
  const end = html.indexOf(END);
  if (start < 0 || end < start) return html; // no markers: serve the page as it is
  return html.slice(0, start + START.length) + "\n    " + head + "\n    " + html.slice(end);
}
