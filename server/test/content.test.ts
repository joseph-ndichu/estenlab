// The library's content files: the real ones are valid, and mistakes in a
// report file are caught with a clear message before the database changes.

import path from "node:path";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { categoryFile, loadContent, reportFile } from "../src/library/content.js";

describe("content files", () => {
  it("the project's own content is valid", () => {
    const { categories, reports } = loadContent(path.resolve("../content"));
    expect(categories).toHaveLength(10);
    expect(reports).toHaveLength(0); // reports are uploaded on /admin
  });

  const good = {
    slug: "cloud-review",
    title: "Cloud Review",
    published: "2026-03-01",
    category: "network-security",
    type: "Technical Report",
    pdf: "cloud-review.pdf",
  };

  it("fills sensible defaults", () => {
    expect(reportFile.parse(good)).toMatchObject({ author: "EstenLab", status: "final", contents: [] });
  });

  it.each([
    ["a bad slug", { slug: "Cloud Review" }],
    ["a bad date", { published: "1 March 2026" }],
    ["a PDF path that leaves the folder", { pdf: "../../server/.env" }],
    ["a type with markup", { type: "<script>" }],
    ["an unknown status", { status: "published" }],
  ])("refuses %s", (_label, change) => {
    expect(reportFile.safeParse({ ...good, ...change }).success).toBe(false);
  });

  it("refuses a category photo path that leaves the assets folder", () => {
    const [category] = JSON.parse(readFileSync(path.resolve("../content/categories.json"), "utf8")) as Array<Record<string, any>>;
    expect(categoryFile.safeParse(category).success).toBe(true);
    for (const jpg of ["assets/../server/.env.jpg", "assets//x.jpg", "assets/./x.jpg", "https://evil.example/x.jpg"]) {
      expect(categoryFile.safeParse({ ...category, photo: { ...category.photo, jpg } }).success).toBe(false);
    }
  });
});
