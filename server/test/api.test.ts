// End-to-end API tests against a real, set-up and seeded database.
// Run:  TEST_DATABASE_URL=<the DATABASE_URL from server/.env> npm test

import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

describe.skipIf(!process.env.TEST_DATABASE_URL)("API with the database", () => {
  let base = "";
  let close = async () => {};

  beforeAll(async () => {
    const { createApp } = await import("../src/app.js");
    const { closePools } = await import("../src/db.js");
    const server = createApp().listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    close = async () => {
      server.close();
      await closePools();
    };
  });
  afterAll(() => close());

  const get = async (path: string) => {
    const response = await fetch(base + path);
    const body = (await response.json()) as any; // test code: shape checked by the assertions
    return { status: response.status, headers: response.headers, body };
  };

  it("is ready", async () => {
    expect((await get("/api/health/ready")).body).toEqual({ ok: true, database: "up" });
  });

  // These tests check the rules, not exact numbers, so they keep passing as
  // real reports are added on the admin page.
  type Row = { slug: string; title: string; category_slug: string; document_type: string; published_on: string };

  it("lists every category, with how many reports each has", async () => {
    const categories = (await get("/api/categories")).body.categories as Array<{ slug: string; report_count: number }>;
    expect(categories).toHaveLength(10); // all of content/categories.json, empty ones too
    const { total } = (await get("/api/reports?limit=1")).body;
    expect(categories.reduce((sum, c) => sum + c.report_count, 0)).toBe(total);
  });

  // A real report to test with. A freshly set-up library has none yet
  // (reports are added on the admin page); then these tests are skipped.
  const firstReport = async (skip: (note: string) => void) => {
    const [report] = (await get("/api/reports?limit=1")).body.reports as Row[];
    if (!report) skip("the library has no published reports yet");
    return report;
  };
  // Two words from a title, in reverse order (search is word by word).
  const wordsOf = (title: string) => title.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2).slice(0, 2).reverse().join(" ");

  it("searches word by word across fields, and % is not a wildcard", async (context) => {
    const report = await firstReport(context.skip);
    const found = (await get(`/api/reports?q=${encodeURIComponent(wordsOf(report.title))}`)).body.reports as Row[];
    expect(found.map((r) => r.slug)).toContain(report.slug);
    expect((await get("/api/reports?q=%25")).body.total).toBe(0);
    expect((await get("/api/reports?q=zzqxv")).body.total).toBe(0);
  });

  it("lists one category's reports, newest first, and searches within it", async (context) => {
    const report = await firstReport(context.skip);
    const list = (await get(`/api/reports?category=${report.category_slug}&limit=50`)).body.reports as Row[];
    expect(list.every((r) => r.category_slug === report.category_slug)).toBe(true);
    const dates = list.map((r) => r.published_on);
    expect(dates).toEqual([...dates].sort().reverse());
    const words = encodeURIComponent(wordsOf(report.title));
    expect((await get(`/api/reports?category=${report.category_slug}&q=${words}`)).body.reports.map((r: Row) => r.slug)).toContain(report.slug);
    const categories = (await get("/api/categories")).body.categories as Array<{ slug: string }>;
    const other = categories.find((c) => c.slug !== report.category_slug)!.slug;
    expect((await get(`/api/reports?category=${other}&q=${words}`)).body.reports.map((r: Row) => r.slug)).not.toContain(report.slug);
  });

  it("pages results without gaps or repeats", async () => {
    const all = (await get("/api/reports?limit=50")).body;
    const first = (await get("/api/reports?limit=1&page=1")).body;
    const second = (await get("/api/reports?limit=1&page=2")).body;
    expect(first).toMatchObject({ total: all.total, page: 1, pages: Math.max(1, all.total) }); // always at least one page
    expect([...first.reports, ...second.reports].map((r: Row) => r.slug)).toEqual(all.reports.slice(0, 2).map((r: Row) => r.slug));
    expect(first).not.toHaveProperty("facets");
  });

  it("returns a report with its contents and v1-ordered related reports", async (context) => {
    const { body } = await get(`/api/reports/${(await firstReport(context.skip)).slug}`);
    expect(Array.isArray(body.sections)).toBe(true);
    expect(body.report).not.toHaveProperty("is_sample");
    if (body.report.pdf_path) expect(body.report.pdf_path).toMatch(/^\/documents\/[A-Za-z0-9._-]+\.pdf$/);
    // Related: same category first, then the same type, then the rest.
    const rank = (r: Row) => (r.category_slug === body.report.category_slug ? 0 : r.document_type === body.report.document_type ? 1 : 2);
    const ranks = (body.related as Row[]).map(rank);
    expect(ranks).toEqual([...ranks].sort());
  });

  it("answers missing things with a safe 404", async () => {
    const missing = await get("/api/reports/not-a-real-report");
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ error: "Report not found", code: "report_not_found" });
    expect((await get("/api/categories/nope")).status).toBe(404);
    expect((await get(`/api/news/image/${"a".repeat(32)}`)).status).toBe(404);
  });

  it("serves the articles list, and news in the shape the page expects", async () => {
    const articles = await get("/api/articles");
    expect(articles.status).toBe(200);
    expect(Array.isArray(articles.body.articles)).toBe(true);
    expect((await get("/api/articles/not-a-real-article")).status).toBe(404);
    const { resolvePage } = await import("../src/seo/render.js");
    expect((await resolvePage("/articles/not-a-real-article", new URLSearchParams())).status).toBe(404);
    const news = await get("/api/news");
    expect(Array.isArray(news.body.items)).toBe(true);
    for (const item of news.body.items) {
      expect(item.url).toMatch(/^https:\/\//);
      expect(item).not.toHaveProperty("image_url");
      if (item.image) expect(item.image).toMatch(/^\/api\/news\/image\/[a-f0-9]{32}$/);
    }
  });
});
