// Search building, input validation, SEO rules, v1 redirects and the
// security headers - none of these need a database.

import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { categoryMeta, pageMeta, reportMeta, type MetaReport } from "../../shared/seo.js";
import { createApp } from "../src/app.js";
import { closePools } from "../src/db.js";
import { buildReportFilter, escapeLike } from "../src/library/queries.js";
import { reportSearch, slugParams } from "../src/library/schemas.js";
import { legacyRedirect } from "../src/seo/legacy.js";
import { injectHead, renderHead, resolvePage } from "../src/seo/render.js";

describe("library search", () => {
  it("matches every word, using placeholders only", () => {
    const { where, values } = buildReportFilter({ search: "Zero  trust", categorySlug: "x' or 1=1" });
    expect(values).toEqual(["%zero%", "%trust%", "x' or 1=1"]);
    expect(where).not.toContain("1=1");
    expect(where.match(/\$\d/g)).toEqual(["$1", "$2", "$3"]);
  });
  it("treats % and _ as plain characters", () => expect(escapeLike("100%_\\")).toBe("100\\%\\_\\\\"));
  it("validates input", () => {
    expect(reportSearch.parse({})).toEqual({ q: "", page: 1, limit: 20 });
    expect(reportSearch.safeParse({ q: "x".repeat(101) }).success).toBe(false);
    expect(reportSearch.safeParse({ limit: "500" }).success).toBe(false);
    expect(reportSearch.safeParse({ category: "../etc" }).success).toBe(false);
    expect(reportSearch.safeParse({ category: "network-security", q: "firewall", page: "2" }).success).toBe(true);
    for (const slug of ["../etc", "Upper", "a--b", "a/b", "a b"]) expect(slugParams.safeParse({ slug }).success).toBe(false);
  });
});

describe("SEO rules (v1)", () => {
  const report: MetaReport = {
    slug: "zero-trust-architecture-design",
    title: "Zero-Trust Architecture Design: Identity, Policy and Network",
    abstract: "A design.",
    author: "EstenLab",
    published_on: "2025-05-02",
    category_name: "Security Architecture",
    document_type: "Design Document",
    keywords: [],
    pdf_path: "/documents/a.pdf",
    status: "final",
  };
  it("keeps drafts, PDF-less reports, empty categories and 404s out of search engines", () => {
    expect(reportMeta(report).noindex).toBe(false);
    expect(reportMeta({ ...report, status: "draft" }).noindex).toBe(true);
    expect(reportMeta({ ...report, pdf_path: null }).noindex).toBe(true);
    expect(categoryMeta({ name: "A", slug: "a", description: "" }, 0).noindex).toBe(true);
    expect(pageMeta("notFound", "/x").robots).toMatch(/^noindex/);
    expect(reportMeta(report).title).toBe("EstenLab | Zero-Trust Architecture Design");
  });
  it("knows Games, the Lab and Articles, and keeps a library search out of search engines", async () => {
    const none = new URLSearchParams();
    // Draft pages (shared/site.ts draftPages) do not exist on the live site.
    expect(await resolvePage("/games", none)).toMatchObject({ status: 404 });
    expect(await resolvePage("/lab", none)).toMatchObject({ status: 404 });
    expect((await resolvePage("/research", new URLSearchParams("q=firewall"))).meta.noindex).toBe(true);
    expect((await resolvePage("/research", none)).meta.noindex).toBe(false);
    expect(await resolvePage("/articles", none)).toMatchObject({ status: 200, meta: { title: "EstenLab | Articles" } });
    expect(legacyRedirect("/articles.html", none)).toBe("/articles");
    expect(legacyRedirect("/articles", none)).toBeNull();
  });
  it("escapes the head so no value can break out", () => {
    const head = renderHead({ ...reportMeta(report), title: `Evil "</title><script>x</script>` }, "https://estenlab.com/");
    expect(head).not.toContain("<script>x");
    expect(head.slice(head.indexOf("application/ld+json")).match(/<\/script>/g)).toHaveLength(1);
    expect(injectHead("<!--seo:start-->old<!--seo:end-->", "new")).toBe("<!--seo:start-->\n    new\n    <!--seo:end-->");
  });
});

describe("v1 addresses redirect", () => {
  const go = (path: string) => {
    const url = new URL(path, "http://x");
    return legacyRedirect(url.pathname, url.searchParams);
  };
  it.each([
    ["/index.html", "/"],
    ["/research.html?q=zero%20trust", "/research"],
    ["/research-network-security.html", "/research/network-security"],
    ["/research-network-security", "/research/network-security"],
    ["/research-vulnerability-assessment?q=CVSS", "/research/vulnerability-assessment?q=CVSS"],
    ["/report-zero-trust-architecture-design", "/reports/zero-trust-architecture-design"],
    ["/category.html?category=Digital%20Forensics", "/research/digital-forensics"],
    ["/document.html?doc=../../etc/passwd", "/research"],
    ["/news.html?desk=kenya", "/news?desk=kenya"],
    ["/news.html?desk=evil", "/news"],
    ["/about.html", "/contact"],
    ["/about", "/contact"],
  ])("%s -> %s", (from, to) => expect(go(from)).toBe(to));
  it("leaves new addresses and files alone", () => {
    expect(go("/research/network-security")).toBeNull();
    expect(go("/documents/my-report.pdf")).toBeNull();
    expect(go("/contact")).toBeNull();
  });
});

describe("HTTP security (no database needed)", () => {
  let base = "";
  let close = () => {};
  beforeAll(async () => {
    const server = createApp().listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    close = () => server.close();
  });
  afterAll(async () => {
    close();
    await closePools();
  });

  it("sends strict security headers on every answer", async () => {
    const response = await fetch(`${base}/api/health`);
    expect(response.status).toBe(200);
    expect(response.headers.get("content-security-policy")).toContain("script-src 'self'");
    expect(response.headers.get("content-security-policy")).toContain("frame-ancestors 'none'");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
    expect(response.headers.get("x-powered-by")).toBeNull();
  });

  it("is read only and rejects bad input before any database query", async () => {
    expect((await fetch(`${base}/api/reports`, { method: "POST" })).status).toBe(405);
    expect((await fetch(`${base}/api/reports/Bad_Slug`)).status).toBe(400);
    expect((await fetch(`${base}/api/reports?q=${"x".repeat(200)}`)).status).toBe(400);
    expect((await fetch(`${base}/api/news?desk=evil`)).status).toBe(400);
    expect((await fetch(`${base}/api/news/image/..%2F..%2Fetc%2Fpasswd`)).status).toBe(400);
    const unknown = await fetch(`${base}/api/nothing`);
    expect(unknown.status).toBe(404);
    expect(await unknown.json()).toEqual({ error: "Not found", code: "not_found" });
  });

  it("sends the contact details from the environment, never from the code", async () => {
    const body = (await (await fetch(`${base}/api/contact`)).json()) as Record<string, unknown>;
    expect(Object.keys(body).sort()).toEqual(["email", "fiverr", "github", "whatsapp"]);
    // Tests do not load server/.env, so nothing is set here.
    expect(body).toEqual({ email: null, whatsapp: null, github: null, fiverr: null });
  });

  it("allows only our own front end through CORS", async () => {
    const good = await fetch(`${base}/api/health`, { headers: { Origin: "http://localhost:5173" } });
    expect(good.headers.get("access-control-allow-origin")).toBe("http://localhost:5173");
    const bad = await fetch(`${base}/api/health`, { headers: { Origin: "https://evil.example" } });
    expect(bad.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("redirects v1 addresses permanently", async () => {
    const response = await fetch(`${base}/report-zero-trust-architecture-design.html`, { redirect: "manual" });
    expect(response.status).toBe(301);
    expect(response.headers.get("location")).toBe("/reports/zero-trust-architecture-design");
  });
});

describe("library answers are never shown stale", () => {
  it("tell browsers to check for changes before reusing a copy", async () => {
    const { revalidate } = await import("../src/http/middleware.js");
    const headers: Record<string, string> = {};
    let passed = false;
    revalidate({} as never, { setHeader: (name: string, value: string) => (headers[name] = value) } as never, () => (passed = true));
    expect(headers["Cache-Control"]).toBe("no-cache");
    expect(passed).toBe(true);
  });
});
