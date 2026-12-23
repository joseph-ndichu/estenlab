// ---------------------------------------------------------------------------
// worker/src/index.ts - the whole EstenLab server as one Cloudflare Worker.
//
// It does what server/ does on a VPS, using Cloudflare's own services:
//   - the React site (client/dist) is served as static assets,
//   - the library, articles and news are read from D1 (SQLite),
//   - /api/lab/* checks run from Cloudflare's network,
//   - pages get their search-engine tags added on the way out.
//
// The news list is refreshed by a GitHub Action (see .github/workflows/news.yml),
// because the free Workers plan allows only 10 ms of CPU per run, which is not
// enough to read 38 news feeds.
// ---------------------------------------------------------------------------

import { cleanDomain, type DomainReport, type LabConnection } from "../../shared/lab.js";
import { articleMeta, categoryMeta, pageMeta, reportMeta, type PageMeta } from "../../shared/seo.js";
import { draftPages, libraryRules, newsRules, site } from "../../shared/site.js";
import { renderMarkdown } from "../../server/src/articles/markdown.js";
import { analyseEmail, analyseWebsite, type EmailRecords, type SiteFacts } from "../../server/src/lab/analysis.js";
import { legacyRedirect } from "../../server/src/seo/legacy.js";
import { handleAdmin } from "./admin/routes.js";
import { HttpError } from "./admin/http.js";
import type { Env } from "./types.js";
import { escapeHtml, injectHead, renderHead } from "./seo.js";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// ---- Small helpers -----------------------------------------------------------

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
}

function intParam(value: string | null, fallback: number, min: number, max: number, name: string): number {
  if (value === null || value === "") return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < min || number > max) {
    throw new HttpError(400, `${name} must be a whole number from ${min} to ${max}.`, "invalid_request");
  }
  return number;
}

function list(value: unknown): string[] {
  try {
    const parsed = JSON.parse(String(value ?? "[]"));
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

const isoNow = (offsetMs = 0) => new Date(Date.now() + offsetMs).toISOString().replace(/\.\d{3}Z$/, "Z");

const indexing = (env: Env) => ["on", "true", "1"].includes((env.PUBLIC_INDEXING ?? "").toLowerCase());

function siteUrl(env: Env): string {
  const value = (env.SITE_URL ?? "").trim();
  if (!value) return "";
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return "";
    url.pathname = url.pathname.replace(/\/+$/, "") + "/";
    url.search = "";
    url.hash = "";
    return url.href;
  } catch {
    return "";
  }
}

async function rows<T>(env: Env, sql: string, ...values: unknown[]): Promise<T[]> {
  return (await env.DB.prepare(sql).bind(...values).all<T>()).results;
}

// ---- Library -----------------------------------------------------------------

const CATEGORY_COLUMNS = `c.id, c.name, c.slug, c.description, c.photo_src, c.photo_webp, c.photo_small,
  c.photo_width, c.photo_height, c.photo_small_width, c.photo_alt`;

const REPORT_COLUMNS = `r.id, r.slug, r.title, r.subtitle, r.abstract, r.author, r.published_on,
  r.category_id, c.name as category_name, c.slug as category_slug, r.document_type,
  r.keywords, r.tools, r.pdf_path, r.featured, r.download_allowed, r.status`;

const SEARCH_TEXT = `(r.title || ' ' || r.subtitle || ' ' || r.abstract || ' ' || c.name || ' ' || r.document_type
  || ' ' || r.keywords || ' ' || r.tools)`;

type ReportRow = Record<string, unknown> & { id: number; category_id: number; document_type: string };

function report(row: ReportRow) {
  return {
    ...row,
    keywords: list(row.keywords),
    tools: list(row.tools),
    featured: row.featured === 1,
    download_allowed: row.download_allowed === 1,
  };
}

const escapeLike = (value: string) => value.replace(/[\\%_]/g, (character) => `\\${character}`);

async function listCategories(env: Env) {
  return rows(
    env,
    `select ${CATEGORY_COLUMNS}, count(r.id) as report_count
       from categories c left join reports r on r.category_id = c.id and r.status = 'final'
      group by c.id order by c.sort_order, c.name`,
  );
}

async function findCategory(env: Env, slug: string) {
  const [row] = await rows(
    env,
    `select ${CATEGORY_COLUMNS},
            (select count(*) from reports r where r.category_id = c.id and r.status = 'final') as report_count
       from categories c where c.slug = ?1`,
    slug,
  );
  return (row as (Record<string, unknown> & { report_count: number; name: string; slug: string; description: string }) | undefined) ?? null;
}

async function findReport(env: Env, slug: string) {
  const [row] = await rows<ReportRow>(
    env,
    `select ${REPORT_COLUMNS} from reports r join categories c on c.id = r.category_id
      where r.slug = ?1 and r.status = 'final'`,
    slug,
  );
  return row ? report(row) : null;
}

async function searchReports(env: Env, q: string, category: string | null, limit: number, page: number) {
  const conditions = ["r.status = 'final'"];
  const values: unknown[] = [];
  for (const word of q.toLowerCase().split(/\s+/).filter(Boolean).slice(0, 8)) {
    values.push(`%${escapeLike(word)}%`);
    conditions.push(`${SEARCH_TEXT} like ?${values.length} escape '\\'`);
  }
  if (category) {
    values.push(category);
    conditions.push(`c.slug = ?${values.length}`);
  }
  const where = conditions.join(" and ");
  const offset = (page - 1) * limit;
  const found = await rows<ReportRow & { total: number }>(
    env,
    `select ${REPORT_COLUMNS}, count(*) over () as total
       from reports r join categories c on c.id = r.category_id
      where ${where}
      order by r.published_on desc, r.id desc
      limit ?${values.length + 1} offset ?${values.length + 2}`,
    ...values,
    limit,
    offset,
  );
  let total = found[0]?.total ?? 0;
  if (!found.length && offset > 0) {
    const [counted] = await rows<{ total: number }>(
      env,
      `select count(*) as total from reports r join categories c on c.id = r.category_id where ${where}`,
      ...values,
    );
    total = counted?.total ?? 0;
  }
  return { total, reports: found.map(({ total: _total, ...row }) => report(row as ReportRow)) };
}

// ---- Articles ----------------------------------------------------------------

type ArticleRow = { slug: string; title: string; summary: string; body: string; published_on: string; type: string; tags: string };

const readingMinutes = (markdown: string) => Math.max(1, Math.round(markdown.split(/\s+/).filter(Boolean).length / 200));

function articleSummary(row: ArticleRow) {
  return {
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    date: row.published_on,
    type: row.type,
    tags: list(row.tags),
    minutes: readingMinutes(row.body),
  };
}

const ARTICLE_COLUMNS = "slug, title, summary, body, published_on, type, tags";

async function listArticles(env: Env) {
  const found = await rows<ArticleRow>(
    env,
    `select ${ARTICLE_COLUMNS} from articles where status = 'final' order by published_on desc, id desc`,
  );
  return found.map(articleSummary);
}

async function findArticle(env: Env, slug: string) {
  const [row] = await rows<ArticleRow>(env, `select ${ARTICLE_COLUMNS} from articles where slug = ?1 and status = 'final'`, slug);
  return row ? { ...articleSummary(row), html: renderMarkdown(row.body) } : null;
}

// ---- News --------------------------------------------------------------------

type NewsRow = {
  fingerprint: string;
  title: string;
  url: string;
  source: string;
  desk: string;
  region: string;
  published_at: string;
  has_image: number;
};

async function news(env: Env, url: URL) {
  const desk = url.searchParams.get("desk");
  if (desk !== null && !["cyber", "tech", "kenya"].includes(desk)) throw new HttpError(400, "desk is not valid.", "invalid_request");
  const limit = intParam(url.searchParams.get("limit"), 700, 1, 700, "limit");
  const found = await rows<NewsRow>(
    env,
    `select fingerprint, title, url, source, desk, region, published_at, image_url is not null as has_image
       from news_items
      where (?1 is null or desk = ?1) and (?2 is null or region = ?2)
        and published_at > ?3 and published_at < ?4
      order by published_at desc limit ?5`,
    desk && desk !== "kenya" ? desk : null,
    desk === "kenya" ? "Kenya" : null,
    isoNow(-newsRules.recentDays * 86_400_000),
    isoNow(5 * 60_000),
    limit,
  );
  const [checked] = await rows<{ checked_at: string | null }>(env, "select max(last_success_at) as checked_at from news_sources");
  return json(
    {
      checkedAt: checked?.checked_at ?? null,
      items: found.map((row) => ({
        id: row.fingerprint,
        title: row.title,
        url: row.url,
        source: row.source,
        desk: row.desk,
        region: row.region,
        publishedAt: row.published_at,
        image: row.has_image ? `/api/news/image/${row.fingerprint}` : null,
      })),
    },
    200,
    { "cache-control": "no-cache" },
  );
}

const PICTURE_TYPES = /^image\/(?:jpeg|png|webp|gif|avif)$/i;

// The picture's address was checked when the story was saved. We fetch it from
// the publisher, and Cloudflare keeps a copy for a week.
async function newsImage(env: Env, fingerprint: string): Promise<Response> {
  if (!/^[a-f0-9]{32}$/.test(fingerprint)) throw new HttpError(404, "Picture not found", "image_not_found");
  const [row] = await rows<{ image_url: string }>(env, "select image_url from news_items where fingerprint = ?1 and image_url is not null", fingerprint);
  if (!row) throw new HttpError(404, "Picture not found", "image_not_found");
  let upstream: Response;
  try {
    upstream = await fetch(row.image_url, {
      headers: { accept: "image/avif,image/webp,image/png,image/jpeg,image/gif", "user-agent": "EstenLabNews/2.0" },
      signal: AbortSignal.timeout(8_000),
      cf: { cacheEverything: true, cacheTtl: 604_800 },
    });
  } catch {
    throw new HttpError(404, "Picture not found", "image_not_found");
  }
  const type = upstream.headers.get("content-type") ?? "";
  const size = Number(upstream.headers.get("content-length") ?? 0);
  if (!upstream.ok || !PICTURE_TYPES.test(type) || size > 2_500_000) {
    await upstream.body?.cancel();
    throw new HttpError(404, "Picture not found", "image_not_found");
  }
  return new Response(upstream.body, {
    headers: {
      "content-type": type.split(";")[0],
      "cache-control": "public, max-age=604800, immutable",
      "content-security-policy": "default-src 'none'; sandbox",
    },
  });
}

// ---- Security Lab ------------------------------------------------------------

type Doh = { status: number; answers: Array<{ type: number; data: string }> };

async function dns(name: string, type: string): Promise<Doh> {
  const response = await fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(name)}&type=${type}`, {
    headers: { accept: "application/dns-json" },
    signal: AbortSignal.timeout(4_000),
  });
  if (!response.ok) throw new Error("dns");
  const body = (await response.json()) as { Status: number; Answer?: Array<{ type: number; data: string }> };
  if (body.Status !== 0 && body.Status !== 3) throw new Error("dns");
  return { status: body.Status, answers: body.Answer ?? [] };
}

const TYPE = { A: 1, NS: 2, MX: 15, TXT: 16 } as const;

function txtOf(result: Doh): string[] {
  return result.answers
    .filter((answer) => answer.type === TYPE.TXT)
    .map((answer) => [...answer.data.matchAll(/"((?:[^"\\]|\\.)*)"/g)].map((part) => part[1]).join(""));
}

class UnknownDomainError extends Error {}

async function lookUpEmail(domain: string): Promise<EmailRecords> {
  const [mx, txt, ns, a] = await Promise.all([dns(domain, "MX"), dns(domain, "TXT"), dns(domain, "NS"), dns(domain, "A")]);
  if ([mx, txt, ns, a].every((result) => result.status === 3)) throw new UnknownDomainError(domain);

  const labels = domain.split(".");
  let dmarcTxt: string[] = [];
  let dmarcFrom: string | null = null;
  for (let start = 0; start <= labels.length - 2 && start < 3; start++) {
    const parent = labels.slice(start).join(".");
    const found = txtOf(await dns(`_dmarc.${parent}`, "TXT")).filter((record) => /^v=dmarc1/i.test(record.trim()));
    if (found.length) {
      dmarcTxt = found;
      dmarcFrom = parent;
      break;
    }
  }

  return {
    domain,
    mx: mx.answers
      .filter((answer) => answer.type === TYPE.MX)
      .map((answer) => {
        const [priority, exchange] = answer.data.split(" ");
        return { priority: Number(priority), exchange: (exchange ?? "").replace(/\.$/, "") };
      })
      .sort((first, second) => first.priority - second.priority)
      .map((entry) => entry.exchange)
      .filter(Boolean),
    txt: txtOf(txt),
    dmarcTxt,
    dmarcFrom,
  };
}

type FrontPage = { status: number; location: string; facts: SiteFacts };

// Cloudflare does not tell a Worker which TLS version or certificate a site
// used, so those two facts are reported as "not measured".
async function getFrontPage(host: string): Promise<FrontPage> {
  const response = await fetch(`https://${host}/`, {
    redirect: "manual",
    headers: { "user-agent": "EstenLabSecurityLab/2.0 (header check requested by a visitor)", accept: "text/html,*/*;q=0.5" },
    signal: AbortSignal.timeout(6_000),
  });
  const headers: Record<string, string> = {};
  response.headers.forEach((value, name) => {
    if (name !== "set-cookie") headers[name] = value.slice(0, 2_000);
  });
  const cookies = response.headers.getSetCookie().slice(0, 20).map((cookie) => cookie.slice(0, 500));
  await response.body?.cancel();
  return {
    status: response.status,
    location: response.headers.get("location") ?? "",
    facts: { host, protocol: null, certificateDaysLeft: null, certificateIssuer: null, headers, cookies },
  };
}

function explain(error: unknown): string {
  if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) return "It did not answer in time.";
  return "It could not be reached over an encrypted connection.";
}

async function lookUpSite(domain: string): Promise<{ ok: true; facts: SiteFacts } | { ok: false; host: string; reason: string }> {
  const sameSite = (host: string) => host === domain || host.endsWith(`.${domain}`);
  let first: FrontPage;
  let host = domain;
  try {
    first = await getFrontPage(host);
  } catch (error) {
    if (domain.startsWith("www.")) return { ok: false, host, reason: explain(error) };
    host = `www.${domain}`;
    try {
      first = await getFrontPage(host);
    } catch {
      return { ok: false, host: domain, reason: explain(error) };
    }
  }
  if (first.status >= 300 && first.status < 400 && first.location) {
    try {
      const target = new URL(first.location, `https://${host}/`);
      const next = target.hostname.toLowerCase();
      if (target.protocol === "https:" && (!target.port || target.port === "443") && next !== host && sameSite(next)) {
        return { ok: true, facts: (await getFrontPage(next)).facts };
      }
    } catch {
      /* an unreadable redirect: judge the first answer */
    }
  }
  return { ok: true, facts: first.facts };
}

const domainCache = new Map<string, { at: number; report: DomainReport }>();

async function lab(request: Request, url: URL, path: string): Promise<Response> {
  if (path === "/lab/me") {
    const header = (name: string) => (request.headers.get(name) ?? "").slice(0, 400);
    const ip = header("cf-connecting-ip");
    const body: LabConnection = {
      ip,
      ipIsPublic: Boolean(ip),
      userAgent: header("user-agent"),
      languages: header("accept-language"),
      doNotTrack: header("dnt") === "1",
      globalPrivacyControl: header("sec-gpc") === "1",
      encrypted: url.protocol === "https:",
    };
    return json(body);
  }

  if (path === "/lab/pwned") {
    const prefix = url.searchParams.get("prefix") ?? "";
    if (!/^[0-9A-Fa-f]{5}$/.test(prefix)) throw new HttpError(400, "prefix must be 5 hash characters", "invalid_request");
    let text: string;
    try {
      const response = await fetch(`https://api.pwnedpasswords.com/range/${prefix.toUpperCase()}`, {
        headers: { accept: "text/plain", "user-agent": "EstenLabLab/2.0" },
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) throw new Error("status");
      text = await response.text();
    } catch {
      throw new HttpError(503, "The leaked-password list could not be reached. Please try again in a moment.", "pwned_unavailable");
    }
    const lines = text.split(/\r?\n/).filter((line) => /^[0-9A-F]{35}:\d{1,12}$/.test(line));
    return new Response(lines.join("\n"), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  }

  if (path === "/lab/domain") {
    const domain = cleanDomain(url.searchParams.get("name") ?? "");
    if (!domain) throw new HttpError(400, "That does not look like a domain name. Try something like example.co.ke.", "invalid_domain");
    const cached = domainCache.get(domain);
    if (cached && Date.now() - cached.at < 5 * 60_000) return json(cached.report);

    let emailRecords: EmailRecords;
    try {
      emailRecords = await lookUpEmail(domain);
    } catch (error) {
      if (error instanceof UnknownDomainError) throw new HttpError(404, `We could not find the domain ${domain}. Check the spelling.`, "unknown_domain");
      throw new HttpError(503, "The domain's records could not be read just now. Please try again.", "dns_unavailable");
    }
    const found = await lookUpSite(domain);
    const result: DomainReport = {
      domain,
      email: analyseEmail(emailRecords),
      website: found.ok
        ? { reachable: true, host: found.facts.host, ...analyseWebsite(found.facts) }
        : { reachable: false, host: found.host, grade: null, headline: found.reason, findings: [] },
    };
    if (domainCache.size >= 100) domainCache.delete(domainCache.keys().next().value as string);
    domainCache.set(domain, { at: Date.now(), report: result });
    return json(result);
  }

  throw new HttpError(404, "Not found", "not_found");
}

// ---- The API -----------------------------------------------------------------

async function api(request: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname.slice("/api".length) || "/";
  let match: RegExpExecArray | null;

  if (path === "/health") return json({ ok: true });
  if (path === "/health/ready") {
    try {
      await env.DB.prepare("select 1").first();
      return json({ ok: true, database: "up" });
    } catch {
      return json({ ok: false, database: "down" }, 503);
    }
  }

  if (path === "/contact") {
    return json(
      {
        email: env.CONTACT_EMAIL || null,
        whatsapp: env.CONTACT_WHATSAPP || null,
        github: env.CONTACT_GITHUB || null,
        fiverr: env.CONTACT_FIVERR || null,
      },
      200,
      { "cache-control": "public, max-age=300" },
    );
  }

  if (path === "/categories") return json({ categories: await listCategories(env) }, 200, { "cache-control": "no-cache" });

  if ((match = /^\/categories\/([^/]+)$/.exec(path))) {
    if (!SLUG.test(match[1]) || match[1].length > 120) throw new HttpError(400, "slug is not a valid address", "invalid_request");
    const category = await findCategory(env, match[1]);
    if (!category) throw new HttpError(404, "Category not found", "category_not_found");
    return json({ category }, 200, { "cache-control": "no-cache" });
  }

  if (path === "/reports") {
    const q = (url.searchParams.get("q") ?? "").trim();
    if (q.length > 100) throw new HttpError(400, "q must be 100 characters or fewer", "invalid_request");
    const category = url.searchParams.get("category");
    if (category && (!SLUG.test(category) || category.length > 120)) throw new HttpError(400, "category is not valid", "invalid_request");
    const limit = intParam(url.searchParams.get("limit"), libraryRules.pageSize, 1, 50, "limit");
    const page = intParam(url.searchParams.get("page"), 1, 1, 1000, "page");
    const { reports, total } = await searchReports(env, q, category, limit, page);
    return json({ total, page, pageSize: limit, pages: Math.max(1, Math.ceil(total / limit)), reports }, 200, { "cache-control": "no-cache" });
  }

  if ((match = /^\/reports\/([^/]+)$/.exec(path))) {
    if (!SLUG.test(match[1]) || match[1].length > 120) throw new HttpError(400, "slug is not a valid address", "invalid_request");
    const found = await findReport(env, match[1]);
    if (!found) throw new HttpError(404, "Report not found", "report_not_found");
    const [sections, related] = await Promise.all([
      rows(env, "select title, page from report_sections where report_id = ?1 order by position", found.id),
      rows<ReportRow>(
        env,
        `select ${REPORT_COLUMNS} from reports r join categories c on c.id = r.category_id
          where r.id <> ?1 and r.status = 'final'
          order by (r.category_id = ?2) desc, (r.document_type = ?3) desc, r.published_on desc, r.id desc
          limit 3`,
        found.id,
        found.category_id,
        found.document_type,
      ),
    ]);
    return json({ report: found, sections, related: related.map(report) }, 200, { "cache-control": "no-cache" });
  }

  if (path === "/articles") return json({ articles: await listArticles(env) }, 200, { "cache-control": "no-cache" });

  if ((match = /^\/articles\/([^/]+)$/.exec(path))) {
    const article = SLUG.test(match[1]) && match[1].length <= 120 ? await findArticle(env, match[1]) : null;
    if (!article) throw new HttpError(404, "This article was not found.", "not_found");
    return json({ article }, 200, { "cache-control": "no-cache" });
  }

  if (path === "/news") return news(env, url);
  if ((match = /^\/news\/image\/([^/]+)$/.exec(path))) return newsImage(env, match[1]);

  if (path.startsWith("/lab/") && !draftPages.includes("lab")) return lab(request, url, path);

  throw new HttpError(404, "Not found", "not_found");
}

// ---- Report PDFs -------------------------------------------------------------

async function documents(request: Request, env: Env, url: URL): Promise<Response> {
  let path: string;
  try {
    path = decodeURIComponent(url.pathname);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!/^\/documents\/[A-Za-z0-9._-]+\.pdf$/.test(path)) return new Response("Not found\n", { status: 404 });
  const name = path.slice("/documents/".length);
  const draft = await env.DB.prepare("select 1 from reports where pdf_path = ?1 and status = 'draft' limit 1").bind(path).first();
  if (draft) return new Response(null, { status: 404 });
  // PDFs uploaded on the admin page live in R2; content-file PDFs are static assets.
  if (env.MEDIA) {
    const object = await env.MEDIA.get(`documents/${name}`);
    if (object) {
      return new Response(object.body, {
        headers: {
          "content-type": "application/pdf",
          "cache-control": "public, max-age=604800",
          "content-disposition": "inline",
        },
      });
    }
  }
  const file = await env.ASSETS.fetch(request);
  // On Pages, a missing asset comes back as the SPA shell with 200 text/html,
  // so only answer when the asset server really found a PDF.
  if (!file.ok || !(file.headers.get("content-type") ?? "").includes("application/pdf")) {
    return new Response("Not found\n", { status: 404 });
  }
  const result = new Response(file.body, file);
  result.headers.set("cache-control", "public, max-age=604800");
  result.headers.set("content-disposition", "inline");
  return result;
}

// ---- Article pictures ----------------------------------------------------------

const ARTICLE_IMAGE = /^\/article-images\/([a-f0-9]{32}\.(?:webp|jpg|png))$/;

const IMAGE_TYPES: Record<string, string> = { webp: "image/webp", jpg: "image/jpeg", png: "image/png" };

async function articleImage(env: Env, file: string): Promise<Response> {
  const object = env.MEDIA ? await env.MEDIA.get(`article-images/${file}`) : null;
  if (!object) return new Response("Not found\n", { status: 404 });
  const type = IMAGE_TYPES[file.split(".").pop() ?? ""] ?? "application/octet-stream";
  return new Response(object.body, {
    headers: {
      "content-type": type,
      "cache-control": "public, max-age=31536000, immutable",
      "content-security-policy": "default-src 'none'; sandbox",
    },
  });
}

// ---- robots.txt and sitemap.xml ---------------------------------------------

async function robots(env: Env): Promise<Response> {
  const base = siteUrl(env);
  const lines = indexing(env) ? ["User-agent: *", "Allow: /", "Disallow: /api/"] : ["User-agent: *", "Disallow: /"];
  if (base && indexing(env)) lines.push("", `Sitemap: ${new URL("sitemap.xml", base).href}`);
  return new Response(lines.join("\n") + "\n", { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "public, max-age=3600" } });
}

async function sitemap(env: Env): Promise<Response> {
  const base = siteUrl(env);
  if (!base || !indexing(env)) return new Response("Not found\n", { status: 404, headers: { "content-type": "text/plain" } });
  const [categories, reports, articles] = await Promise.all([
    listCategories(env) as Promise<Array<{ slug: string; report_count: number }>>,
    rows<{ slug: string; published_on: string }>(
      env,
      "select slug, published_on from reports where status = 'final' and pdf_path is not null order by published_on desc",
    ),
    listArticles(env),
  ]);
  const entries: Array<{ path: string; lastmod?: string }> = [
    { path: "/" },
    { path: "/research" },
    { path: "/news" },
    ...["games", "lab"].filter((key) => !draftPages.includes(key)).map((key) => ({ path: `/${key}` })),
    { path: "/contact" },
    { path: "/articles" },
    ...articles.map((article) => ({ path: `/articles/${article.slug}`, lastmod: article.date })),
    ...(site.projects.length ? [{ path: "/projects" }] : []),
    ...categories.filter((category) => category.report_count > 0).map((category) => ({ path: `/research/${category.slug}` })),
    ...reports.map((entry) => ({ path: `/reports/${entry.slug}`, lastmod: entry.published_on })),
  ];
  const body = entries
    .map((entry) => {
      const loc = escapeHtml(new URL(entry.path.replace(/^\//, ""), base).href);
      return `  <url><loc>${loc}</loc>${entry.lastmod ? `<lastmod>${entry.lastmod}</lastmod>` : ""}</url>`;
    })
    .join("\n");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`,
    { headers: { "content-type": "application/xml; charset=utf-8", "cache-control": "public, max-age=3600" } },
  );
}

// ---- The pages ---------------------------------------------------------------

async function resolvePage(env: Env, pathname: string, search: URLSearchParams): Promise<{ meta: PageMeta; status: number }> {
  const clean = pathname.length > 1 ? pathname.replace(/\/+$/, "") : pathname;
  const searching = Boolean(search.get("q")?.trim());

  if (clean === "/") return { meta: pageMeta("home", "/"), status: 200 };
  if (clean === "/news") return { meta: pageMeta("news", "/news"), status: 200 };
  if (clean === "/games" && !draftPages.includes("games")) return { meta: pageMeta("games", "/games"), status: 200 };
  if (clean === "/lab" && !draftPages.includes("lab")) return { meta: pageMeta("lab", "/lab"), status: 200 };
  if (clean === "/contact") return { meta: pageMeta("contact", "/contact"), status: 200 };
  if (clean === "/articles") return { meta: pageMeta("articles", "/articles"), status: 200 };
  if (clean === "/admin") return { meta: pageMeta("admin", "/admin", { noindex: true }), status: 200 };
  if (clean === "/projects") return { meta: pageMeta("projects", "/projects", { noindex: !site.projects.length }), status: 200 };
  if (clean === "/research") return { meta: pageMeta("research", "/research", { noindex: searching }), status: 200 };

  let match = /^\/research\/([^/]+)$/.exec(clean);
  if (match) {
    const category = SLUG.test(match[1]) ? await findCategory(env, match[1]) : null;
    return { meta: categoryMeta(category, category?.report_count ?? 0, searching), status: category ? 200 : 404 };
  }
  match = /^\/articles\/([^/]+)$/.exec(clean);
  if (match) {
    const article = SLUG.test(match[1]) ? await findArticle(env, match[1]) : null;
    return { meta: articleMeta(article), status: article ? 200 : 404 };
  }
  match = /^\/reports\/([^/]+)$/.exec(clean);
  if (match) {
    const found = SLUG.test(match[1]) ? await findReport(env, match[1]) : null;
    return { meta: reportMeta(found as Parameters<typeof reportMeta>[0]), status: found ? 200 : 404 };
  }
  return { meta: pageMeta("notFound", clean), status: 404 };
}

async function servePage(request: Request, env: Env, url: URL): Promise<Response> {
  // A real file (favicon, theme.js, a photo) is sent as it is.
  const asset = await env.ASSETS.fetch(request);
  if (asset.status === 200 && !(asset.headers.get("content-type") ?? "").includes("text/html")) return asset;
  await asset.body?.cancel();

  if (/^\/(?:static|assets|documents|pdfjs)\//.test(url.pathname)) return new Response("Not found\n", { status: 404 });

  const shell = await env.ASSETS.fetch(new Request(new URL("/index.html", url), { headers: { accept: "text/html" } }));
  if (!shell.ok) return new Response("The website is not built: client/dist/index.html is missing.\n", { status: 500 });
  const template = await shell.text();

  let page: { meta: PageMeta; status: number };
  try {
    page = await resolvePage(env, url.pathname, url.searchParams);
  } catch {
    page = { meta: pageMeta("home", url.pathname, { noindex: true }), status: 503 };
  }
  const html = injectHead(template, renderHead(page.meta, siteUrl(env)));
  return new Response(request.method === "HEAD" ? null : html, {
    status: page.status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-cache" },
  });
}

// ---- Headers on every answer -------------------------------------------------

function securityHeaders(env: Env): Record<string, string> {
  const https = siteUrl(env).startsWith("https://");
  const csp = [
    "default-src 'none'", "script-src 'self'", "script-src-attr 'none'", "style-src 'self'", "style-src-elem 'self'",
    "style-src-attr 'unsafe-inline'", "img-src 'self' data:", "font-src 'self' data:", "connect-src 'self'",
    "worker-src 'self'", "manifest-src 'self'", "media-src 'none'", "frame-src 'none'", "object-src 'none'",
    "base-uri 'none'", "form-action 'self'", "frame-ancestors 'none'",
    ...(https ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
  return {
    "Content-Security-Policy": csp,
    "X-Frame-Options": "DENY",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "same-origin",
    "Permissions-Policy":
      "camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), display-capture=(), accelerometer=(), gyroscope=(), magnetometer=(), fullscreen=(self)",
    "Cross-Origin-Opener-Policy": "same-origin",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Origin-Agent-Cluster": "?1",
    "X-Permitted-Cross-Domain-Policies": "none",
    "X-XSS-Protection": "0",
    ...(https ? { "Strict-Transport-Security": "max-age=31536000; includeSubDomains" } : {}),
    ...(indexing(env) ? {} : { "X-Robots-Tag": "noindex, nofollow, nosnippet" }),
  };
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    let response: Response;
    try {
      response = await handle(request, env, url);
    } catch (error) {
      if (error instanceof HttpError) response = json({ error: error.message, code: error.code }, error.status);
      else {
        console.error("request failed", error instanceof Error ? error.message : String(error));
        response = json({ error: "The server could not answer that request.", code: "server_error" }, 500);
      }
    }
    const final = new Response(response.body, response);
    for (const [name, value] of Object.entries(securityHeaders(env))) final.headers.set(name, value);
    if (url.pathname === "/admin" || url.pathname.startsWith("/api/admin")) {
      final.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive");
    }
    return final;
  },
} satisfies ExportedHandler<Env>;

async function handle(request: Request, env: Env, url: URL): Promise<Response> {
  const isApi = url.pathname === "/api" || url.pathname.startsWith("/api/");
  let match: RegExpExecArray | null;

  // The admin API speaks every method and checks its own rules.
  if (isApi && url.pathname.startsWith("/api/admin")) return handleAdmin(request, env, url);

  if (request.method !== "GET" && request.method !== "HEAD") {
    if (isApi) return json({ error: "Method not allowed", code: "method_not_allowed" }, 405, { Allow: "GET, HEAD" });
    return new Response("Method not allowed\n", { status: 405, headers: { Allow: "GET, HEAD" } });
  }

  const target = legacyRedirect(url.pathname, url.searchParams);
  if (target) return Response.redirect(new URL(target, url).href, 301);

  if (isApi) return api(request, env, url);
  if (url.pathname.startsWith("/documents/")) return documents(request, env, url);
  if ((match = ARTICLE_IMAGE.exec(url.pathname))) return articleImage(env, match[1]);
  if (url.pathname === "/robots.txt") return robots(env);
  if (url.pathname === "/sitemap.xml") return sitemap(env);
  return servePage(request, env, url);
}
