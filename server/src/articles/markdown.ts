// ---------------------------------------------------------------------------
// articles/markdown.ts - a small, safe Markdown-to-HTML converter for the
// articles (uploaded on the admin page).
//
// Only what an article needs, nothing more:
//   # or ##, ###     a heading, a smaller heading (h2, h3: the title is h1)
//   blank line       a new paragraph
//   - item, 1. item  lists
//   > text           a quote
//   ``` ... ```      a block of code
//   **bold**  *italic*  `code`  [text](https://...)
//   ![what it shows](/article-images/<file>.webp "Caption")
//                    a picture, on a line of its own, with an optional caption
//
// Security: every character of the text is HTML-escaped first, so nothing in
// a file can become a tag or a script. Links must be https (or a path on our
// own site starting with "/"); anything else stays plain text. Outside links
// open in a new tab with rel="noopener noreferrer". Pictures must be our own
// article pictures (/article-images/<32 letters>.webp, saved by the admin
// page). Raw HTML in a file is shown as text, never run.
// ---------------------------------------------------------------------------

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

// A link target we allow: https, or our own site's paths.
function safeHref(raw: string): string | null {
  const href = raw.trim();
  if (/^\/(?!\/)[^\s"'<>]*$/.test(href)) return href;
  try {
    const url = new URL(href);
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

// Bold, italic, code and links inside one line of text.
export function inline(text: string): string {
  const codes: string[] = [];
  // Code spans first, so nothing inside them is changed.
  let out = escapeHtml(text).replace(/`([^`]+)`/g, (_m, code: string) => {
    codes.push(`<code>${code}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });
  // [text](address): the address was escaped above, so decode &amp; back for checking.
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label: string, address: string) => {
    const href = safeHref(address.replace(/&amp;/g, "&"));
    if (!href) return match;
    const outside = !href.startsWith("/");
    const attrs = outside ? ' target="_blank" rel="noopener noreferrer"' : "";
    return `<a href="${escapeHtml(href)}"${attrs}>${label}</a>`;
  });
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/(^|[^*])\*([^*\s][^*]*)\*/g, "$1<em>$2</em>");
  // eslint-disable-next-line no-control-regex -- our own placeholder character
  return out.replace(/\u0000(\d+)\u0000/g, (_m, index: string) => codes[Number(index)]);
}

// Our own article pictures only (articles/images.ts names them). The
// Cloudflare deployment stores the browser-re-encoded type (webp, or jpg
// when the browser cannot encode WebP), so the extension varies.
export const PICTURE = /^\/article-images\/[a-f0-9]{32}\.(?:webp|jpe?g|png)$/;
// eslint-disable-next-line security/detect-unsafe-regex -- linear: anchored, and each part matches different characters
export const PICTURE_LINE = /^!\[([^\]]*)\]\(([^\s)]+)(?:\s+"([^"]*)")?\)$/;

function picture(alt: string, src: string, caption: string | undefined): string | null {
  if (!PICTURE.test(src)) return null;
  const note = caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : "";
  return `<figure><img src="${src}" alt="${escapeHtml(alt)}" loading="lazy" decoding="async">${note}</figure>`;
}

export function renderMarkdown(source: string): string {
  const lines = source.replace(/\r\n?/g, "\n").split("\n");
  const html: string[] = [];
  let paragraph: string[] = [];
  let list: { tag: "ul" | "ol"; items: string[] } | null = null;
  let quote: string[] = [];

  const flushParagraph = () => {
    if (paragraph.length) html.push(`<p>${inline(paragraph.join(" "))}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (list) html.push(`<${list.tag}>${list.items.map((item) => `<li>${inline(item)}</li>`).join("")}</${list.tag}>`);
    list = null;
  };
  const flushQuote = () => {
    if (quote.length) html.push(`<blockquote><p>${inline(quote.join(" "))}</p></blockquote>`);
    quote = [];
  };
  const flushAll = () => {
    flushParagraph();
    flushList();
    flushQuote();
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed.startsWith("```")) {
      flushAll();
      const code: string[] = [];
      for (i++; i < lines.length && !lines[i].trim().startsWith("```"); i++) code.push(lines[i]);
      html.push(`<pre><code>${escapeHtml(code.join("\n"))}</code></pre>`);
      continue;
    }
    if (!trimmed) {
      flushAll();
      continue;
    }
    const image = PICTURE_LINE.exec(trimmed);
    if (image) {
      const figure = picture(image[1], image[2], image[3]);
      if (figure) {
        flushAll();
        html.push(figure);
        continue;
      }
    }
    const heading = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    if (heading) {
      flushAll();
      const level = heading[1].length === 3 ? 3 : 2; // # and ## -> h2, ### -> h3
      html.push(`<h${level}>${inline(heading[2])}</h${level}>`);
      continue;
    }
    const bullet = /^[-*]\s+(.+)$/.exec(trimmed);
    const numbered = /^\d+[.)]\s+(.+)$/.exec(trimmed);
    if (bullet || numbered) {
      flushParagraph();
      flushQuote();
      const tag = bullet ? "ul" : "ol";
      if (list && list.tag !== tag) flushList();
      list ??= { tag, items: [] };
      list.items.push((bullet ?? numbered)![1]);
      continue;
    }
    if (trimmed.startsWith(">")) {
      flushParagraph();
      flushList();
      quote.push(trimmed.replace(/^>\s?/, ""));
      continue;
    }
    // A line that continues a list item (indented) joins that item.
    if (list && /^\s{2,}\S/.test(line)) {
      list.items[list.items.length - 1] += " " + trimmed;
      continue;
    }
    flushList();
    flushQuote();
    paragraph.push(trimmed);
  }
  flushAll();
  return html.join("\n");
}
