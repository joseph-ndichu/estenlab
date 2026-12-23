// The articles: the Markdown converter's safety rules, and finding pictures.
// No database needed.

import { describe, expect, it } from "vitest";
import { picturesUsed } from "../src/articles/adminRoutes.js";
import { renderMarkdown } from "../src/articles/markdown.js";

describe("the Markdown converter", () => {
  it("turns headings, paragraphs, lists, quotes and code into HTML", () => {
    const html = renderMarkdown("# Big\n\nOne line\nsame paragraph.\n\n- a\n- b\n\n1. first\n2. second\n\n> wise words\n\n```\nlet x = 1;\n```");
    expect(html).toContain("<h2>Big</h2>");
    expect(renderMarkdown("## Section\n\n### Smaller")).toBe("<h2>Section</h2>\n<h3>Smaller</h3>");
    expect(html).toContain("<p>One line same paragraph.</p>");
    expect(html).toContain("<ul><li>a</li><li>b</li></ul>");
    expect(html).toContain("<ol><li>first</li><li>second</li></ol>");
    expect(html).toContain("<blockquote><p>wise words</p></blockquote>");
    expect(html).toContain("<pre><code>let x = 1;</code></pre>");
  });
  it("handles bold, italic, code and safe links", () => {
    const html = renderMarkdown("**bold** *italic* `a<b` [site](https://estenlab.com) [home](/research)");
    expect(html).toContain("<strong>bold</strong>");
    expect(html).toContain("<em>italic</em>");
    expect(html).toContain("<code>a&lt;b</code>");
    expect(html).toContain('<a href="https://estenlab.com/" target="_blank" rel="noopener noreferrer">site</a>');
    expect(html).toContain('<a href="/research">home</a>');
  });
  it("shows our own pictures, with a caption, and refuses any other", () => {
    const file = `/article-images/${"a".repeat(32)}.webp`;
    expect(renderMarkdown(`![A diagram](${file} "Figure 1: how it works")`)).toBe(
      `<figure><img src="${file}" alt="A diagram" loading="lazy" decoding="async"><figcaption>Figure 1: how it works</figcaption></figure>`,
    );
    for (const bad of ["https://evil.example/x.webp", "/article-images/../x.webp", "/article-images/x.svg", "lookup.png", 'x" onerror="alert(1)'])
      expect(renderMarkdown(`![x](${bad})`)).not.toContain("<img");
    expect(renderMarkdown(`![<b>x</b>](${file} "<script>")`)).not.toMatch(/<b>|<script/);
  });
  it("never lets HTML or scripts through", () => {
    const html = renderMarkdown('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>\n\n[x](javascript:alert(1)) [y](http://plain.example) [z](//evil.example)');
    expect(html).not.toMatch(/<script|<img|href="javascript|href="http:|href="\/\//);
    expect(html).toContain("&lt;script&gt;");
  });
});

describe("an article's pictures", () => {
  it("are found in the text, only on well-formed picture lines", () => {
    const a = "a".repeat(32);
    const b = "b".repeat(32);
    const text = `![one](/article-images/${a}.webp "Caption")\n\ntext ![inline](/article-images/${b}.webp) more\n![bad](lookup.png)`;
    expect(picturesUsed(text)).toEqual([a + ".webp"]);
  });
});
