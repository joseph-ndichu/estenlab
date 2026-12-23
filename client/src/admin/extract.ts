// ---------------------------------------------------------------------------
// admin/extract.ts - read a PDF in the browser and fill in the report form.
//
// Runs on the admin's own computer (pdf.js, already used by the reader), so
// the server never has to open an untrusted PDF to read it. It looks at:
//   * the PDF's own properties (title, keywords, creation date)
//   * the text of the first pages: the biggest text on page 1 is usually the
//     title; the paragraph after "Abstract"/"Summary" is the abstract; a
//     "Keywords:" line; a written date
//   * the bookmarks (or numbered headings) for the table of contents
// Then it guesses the document type and the best-matching category.
// Every guess is shown in the form, so the admin can correct it.
// ---------------------------------------------------------------------------

import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

GlobalWorkerOptions.workerSrc = workerUrl;

export type Extracted = {
  title: string;
  abstract: string;
  published: string; // YYYY-MM-DD
  type: string;
  category: string; // a category slug, or "" when nothing matched
  keywords: string[];
  contents: Array<{ title: string; page: number | null }>;
  pages: number;
  found: string[]; // which fields came from the document (for the form's note)
};

type Line = { text: string; size: number; page: number };
type Category = { slug: string; name: string; description: string };

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];

// Long dashes (U+2014) become plain hyphens, so none reach the site.
// eslint-disable-next-line no-control-regex -- deliberately removes NUL characters from PDF text
const clean = (text: string) => text.replace(/\s*\u2014\s*/g, " - ").replace(/\s+/g, " ").replace(/\u0000/g, "").trim();

// ---- Reading the text as lines --------------------------------------------------

async function readLines(pdf: PDFDocumentProxy, maxPages: number): Promise<Line[]> {
  const lines: Line[] = [];
  for (let number = 1; number <= Math.min(pdf.numPages, maxPages); number++) {
    const content = await (await pdf.getPage(number)).getTextContent();
    let text = "";
    // How many characters each text size covers on this line: the line's
    // size is the one most of its text uses (a short bold or code-style
    // word must not make a body line look like a heading).
    let sizes = new Map<number, number>();
    const lineSize = () => [...sizes.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
    for (const item of content.items) {
      if (!("str" in item)) continue;
      text += item.str;
      const size = Math.round((Math.abs(item.transform[3]) || item.height || 0) * 10) / 10;
      sizes.set(size, (sizes.get(size) ?? 0) + item.str.trim().length);
      if (item.hasEOL) {
        if (clean(text)) lines.push({ text: clean(text), size: lineSize(), page: number });
        text = "";
        sizes = new Map();
      } else if (item.str && !item.str.endsWith(" ")) {
        text += " ";
      }
    }
    if (clean(text)) lines.push({ text: clean(text), size: lineSize(), page: number });
  }
  return lines;
}

// The most common text size = ordinary body text.
function bodySize(lines: Line[]): number {
  const counts = new Map<number, number>();
  for (const line of lines) counts.set(line.size, (counts.get(line.size) ?? 0) + line.text.length);
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 10;
}

// ---- The fields -----------------------------------------------------------------

function plausibleTitle(value: unknown): string {
  const text = clean(String(value ?? ""));
  if (text.length < 8 || text.length > 250) return "";
  if (/^microsoft (word|powerpoint)|\.(docx?|pdf|pptx?)$|^untitled/i.test(text)) return "";
  return text;
}

function findTitle(lines: Line[], metaTitle: unknown): string {
  const fromMeta = plausibleTitle(metaTitle);
  if (fromMeta) return fromMeta;
  // The biggest text on page 1, joined if it runs over two or three lines.
  const first = lines.filter((line) => line.page === 1 && line.text.length > 2);
  const biggest = Math.max(0, ...first.map((line) => line.size));
  const start = first.findIndex((line) => line.size >= biggest - 0.5);
  if (start < 0) return "";
  const parts: string[] = [];
  for (let index = start; index < first.length && parts.length < 3; index++) {
    if (first[index].size < biggest - 0.5) break;
    parts.push(first[index].text);
  }
  return clean(parts.join(" ")).slice(0, 250);
}

// eslint-disable-next-line security/detect-unsafe-regex -- linear: each repeat must start with "."
const HEADING = /^(?:\d+(?:\.\d+)*\.?\s+\S|keywords?\b|key words\b|index terms\b|introduction\b|contents\b|table of contents\b|background\b|1\s)/i;

function findAbstract(lines: Line[], title: string): string {
  const body = bodySize(lines);
  const start = lines.findIndex((line) => /^(abstract|summary|executive summary)\b/i.test(line.text));
  const collect = (from: number, firstText: string) => {
    const parts = firstText ? [firstText] : [];
    for (let index = from; index < lines.length && parts.join(" ").length < 1500; index++) {
      const line = lines[index];
      if (HEADING.test(line.text) || line.size > body + 1.5) break;
      parts.push(line.text);
    }
    return clean(parts.join(" ").replace(/-\s+(?=[a-z])/g, ""));
  };
  if (start >= 0) {
    const inline = lines[start].text.replace(/^(abstract|summary|executive summary)\s*[:.\u2014–-]?\s*/i, "");
    const text = collect(start + 1, inline);
    if (text.length > 40) return text.slice(0, 2000);
  }
  // No "Abstract" heading: the first body paragraph on page 1-2 (not the title).
  const paragraph = lines.filter((line) => line.page <= 2 && Math.abs(line.size - body) < 0.6 && !title.includes(line.text));
  const text = clean(paragraph.map((line) => line.text).join(" "));
  const sentences = text.match(/[^.!?]+[.!?]+/g) ?? [];
  return clean(sentences.slice(0, 3).join(" ")).slice(0, 800);
}

function findKeywords(lines: Line[], metaKeywords: unknown): string[] {
  let raw = clean(String(metaKeywords ?? ""));
  if (!raw) {
    const line = lines.find((item) => /^(keywords?|key words|index terms)\s*[:\u2014–-]/i.test(item.text));
    raw = line ? line.text.replace(/^(keywords?|key words|index terms)\s*[:\u2014–-]\s*/i, "") : "";
  }
  const words = raw
    .split(/[,;·|]/)
    .map((word) => clean(word).replace(/\.$/, ""))
    .filter((word) => word.length >= 2 && word.length <= 60);
  return [...new Set(words)].slice(0, 12);
}

const iso = (year: number, month: number, day: number) =>
  `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

function validDate(year: number, month: number, day: number): string | null {
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCMonth() !== month - 1 || year < 1990 || date.getTime() > Date.now() + 86_400_000) return null;
  return iso(year, month, day);
}

function findDate(lines: Line[], metaDate: unknown): { value: string; found: boolean } {
  const text = lines.filter((line) => line.page <= 2).map((line) => line.text).join(" ");
  const month = (name: string) => MONTHS.findIndex((m) => m.startsWith(name.toLowerCase().slice(0, 3))) + 1;
  const patterns: Array<[RegExp, (m: RegExpMatchArray) => string | null]> = [
    [/\b(\d{1,2})(?:st|nd|rd|th)?\s+(jan\w*|feb\w*|mar\w*|apr\w*|may|jun\w*|jul\w*|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*)\s+(\d{4})\b/i, (m) => validDate(+m[3], month(m[2]), +m[1])],
    [/\b(jan\w*|feb\w*|mar\w*|apr\w*|may|jun\w*|jul\w*|aug\w*|sep\w*|oct\w*|nov\w*|dec\w*)\s+(\d{1,2}),?\s+(\d{4})\b/i, (m) => validDate(+m[3], month(m[1]), +m[2])],
    [/\b(20\d{2})-(\d{2})-(\d{2})\b/, (m) => validDate(+m[1], +m[2], +m[3])],
  ];
  for (const [pattern, toDate] of patterns) {
    const match = text.match(pattern);
    const value = match && toDate(match);
    if (value) return { value, found: true };
  }
  // The PDF's creation date: "D:20260218..."
  const meta = /^D:(\d{4})(\d{2})(\d{2})/.exec(String(metaDate ?? ""));
  const fromMeta = meta && validDate(+meta[1], +meta[2], +meta[3]);
  if (fromMeta) return { value: fromMeta, found: true };
  const today = new Date();
  return { value: iso(today.getFullYear(), today.getMonth() + 1, today.getDate()), found: false };
}

// Phrases that name a document type, most specific first.
const TYPES: Array<[RegExp, string]> = [
  [/\bcase stud(y|ies)\b/i, "Case Study"],
  [/\bplaybook\b/i, "Playbook"],
  [/\bworking paper\b/i, "Working Paper"],
  [/\bwhite ?paper\b/i, "White Paper"],
  [/\bdesign document\b|\barchitecture design\b/i, "Design Document"],
  [/\bresearch paper\b|\bliterature review\b/i, "Research Paper"],
  [/\btechnical report\b|\bassessment report\b|\bassessment\b/i, "Technical Report"],
];

function findType(title: string, lines: Line[]): { value: string; found: boolean } {
  const firstPage = lines.filter((line) => line.page === 1).map((line) => line.text).join(" ");
  for (const text of [title, firstPage]) {
    for (const [pattern, type] of TYPES) if (pattern.test(text)) return { value: type, found: true };
  }
  return { value: "Technical Report", found: false };
}

// Words that point to each practice area (by category slug).
const CATEGORY_TERMS: Record<string, string[]> = {
  "vulnerability-assessment": ["vulnerab", "cve-", "cvss", "patch", "scan", "exploit", "misconfiguration"],
  "network-security": ["network", "firewall", "segmentation", "vlan", "traffic", "intrusion detection", "router", "snort"],
  "digital-forensics": ["forensic", "evidence", "chain of custody", "acquisition", "memory image", "disk image", "timeline"],
  "incident-response": ["incident", "containment", "eradication", "recovery", "playbook", "triage", "response plan"],
  "security-architecture": ["architecture", "zero trust", "zero-trust", "identity", "design", "micro-segmentation"],
  "threat-analysis": ["threat actor", "apt", "campaign", "ttp", "mitre att&ck", "adversar", "threat intelligence"],
  "risk-assessment": ["risk", "likelihood", "impact", "risk register", "treatment", "residual"],
  "security-auditing": ["audit", "compliance", "iso 27001", "control", "benchmark", "baseline"],
  "security-research": ["research", "literature", "survey", "methodology", "dataset", "study"],
  "cybersecurity-analysis": ["analysis", "posture", "assessment", "evaluation"],
};

function count(text: string, term: string): number {
  let total = 0;
  for (let at = text.indexOf(term); at !== -1; at = text.indexOf(term, at + term.length)) total++;
  return total;
}

function findCategory(title: string, lines: Line[], categories: Category[]): string {
  const text = `${title} ${title} ${lines.map((line) => line.text).join(" ")}`.toLowerCase();
  let best = { slug: "", score: 0 };
  for (const category of categories) {
    const terms = CATEGORY_TERMS[category.slug] ?? category.name.toLowerCase().split(/\s+/).filter((word) => word.length > 4);
    const score = count(text, category.name.toLowerCase()) * 5 + terms.reduce((sum, term) => sum + count(text, term), 0);
    if (score > best.score) best = { slug: category.slug, score };
  }
  return best.slug;
}

type OutlineItem = { title: string; dest: unknown; items?: OutlineItem[] };

async function findContents(pdf: PDFDocumentProxy, lines: Line[]): Promise<Array<{ title: string; page: number | null }>> {
  // 1. The PDF's own bookmarks, with their pages.
  const flatten = (items: OutlineItem[] | null | undefined): OutlineItem[] =>
    (items ?? []).flatMap((item) => [item, ...flatten(item.items)]);
  const outline = flatten((await pdf.getOutline().catch(() => null)) as OutlineItem[] | null);
  if (outline.length) {
    const result: Array<{ title: string; page: number | null }> = [];
    for (const item of outline.slice(0, 120)) {
      let page: number | null = null;
      try {
        const destination = typeof item.dest === "string" ? await pdf.getDestination(item.dest) : item.dest;
        const reference = Array.isArray(destination) ? destination[0] : null;
        if (Number.isInteger(reference)) page = (reference as number) + 1;
        else if (reference) page = (await pdf.getPageIndex(reference as never)) + 1;
      } catch {
        /* a bookmark without a page still names the section */
      }
      const title = clean(item.title).slice(0, 200);
      if (title) result.push({ title, page });
    }
    return result;
  }
  // 2. No bookmarks: numbered headings in the text ("2.1 Scope").
  const body = bodySize(lines);
  const headings = lines.filter(
    // eslint-disable-next-line security/detect-unsafe-regex -- linear: bounded repeats ({0,2}, {2,80})
    (line) => /^\d+(?:\.\d+){0,2}\.?\s+[A-Z][^.]{2,80}$/.test(line.text) && line.size >= body && line.text.length <= 90,
  );
  const seen = new Set<string>();
  return headings
    .filter((line) => !seen.has(line.text) && seen.add(line.text))
    .slice(0, 60)
    .map((line) => ({ title: line.text, page: line.page }));
}

// ---- Everything together --------------------------------------------------------

export async function extractReport(file: ArrayBuffer, categories: Category[]): Promise<Extracted> {
  const loading = getDocument({
    data: new Uint8Array(file.slice(0)), // a copy: pdf.js takes ownership of what it is given
    enableXfa: false,
    useWasm: false,
    cMapUrl: "/pdfjs/cmaps/",
    cMapPacked: true,
    standardFontDataUrl: "/pdfjs/standard_fonts/",
  });
  const pdf = await loading.promise;
  try {
    const { info } = (await pdf.getMetadata().catch(() => ({ info: {} }))) as { info: Record<string, unknown> };
    const lines = await readLines(pdf, 5);
    const headingLines = pdf.numPages > 5 ? await readLines(pdf, 40) : lines;

    const title = findTitle(lines, info.Title);
    const abstract = findAbstract(lines, title);
    const keywords = findKeywords(lines, info.Keywords);
    const date = findDate(lines, info.CreationDate);
    const type = findType(title, lines);
    const category = findCategory(title, lines, categories);
    const contents = await findContents(pdf, headingLines);

    const found = [
      title && "title",
      abstract && "abstract",
      date.found && "date",
      type.found && "type",
      category && "category",
      keywords.length && `${keywords.length} keywords`,
      contents.length && `${contents.length} contents entries`,
    ].filter(Boolean) as string[];

    return { title, abstract, published: date.value, type: type.value, category, keywords, contents, pages: pdf.numPages, found };
  } finally {
    void loading.destroy(); // free the memory and the worker's copy
  }
}
