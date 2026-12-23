// Turns content/categories.json and content/reports/*.json into seed.sql, which
// `wrangler d1 execute` loads into the database. Run: npm run content:load

import { writeFileSync } from "node:fs";
import path from "node:path";
import { loadContent } from "../../server/src/library/content.js";

const q = (value: string | number | boolean | null | undefined): string => {
  if (value === null || value === undefined) return "null";
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "1" : "0";
  return `'${value.replace(/'/g, "''")}'`;
};

const { categories, reports } = loadContent(path.resolve("../content"));
const sql: string[] = [];

categories.forEach((category, index) => {
  sql.push(
    `insert into categories (slug, name, description, sort_order, photo_src, photo_webp, photo_small, photo_width, photo_height, photo_small_width, photo_alt)
     values (${q(category.slug)}, ${q(category.name)}, ${q(category.description)}, ${index + 1}, ${q(category.photo.jpg)}, ${q(category.photo.webp)},
             ${q(category.photo.small)}, ${category.photo.width}, ${category.photo.height}, ${category.photo.smallWidth}, ${q(category.photo.alt)})
     on conflict (slug) do update set name = excluded.name, description = excluded.description, sort_order = excluded.sort_order,
       photo_src = excluded.photo_src, photo_webp = excluded.photo_webp, photo_small = excluded.photo_small,
       photo_width = excluded.photo_width, photo_height = excluded.photo_height,
       photo_small_width = excluded.photo_small_width, photo_alt = excluded.photo_alt;`,
  );
});

// Reports that come from files are replaced as a whole each time.
sql.push("delete from report_sections where report_id in (select id from reports where source = 'content');");
sql.push("delete from reports where source = 'content';");

for (const report of reports) {
  sql.push(
    `insert into reports (slug, title, subtitle, abstract, author, published_on, category_id, document_type, keywords, tools, pdf_path, featured, download_allowed, status, source)
     values (${q(report.slug)}, ${q(report.title)}, ${q(report.subtitle)}, ${q(report.abstract)}, ${q(report.author)}, ${q(report.published)},
             (select id from categories where slug = ${q(report.category)}), ${q(report.type)}, ${q(JSON.stringify(report.keywords))},
             ${q(JSON.stringify(report.tools))}, ${q(report.pdf ? `/documents/${report.pdf}` : null)}, ${q(report.featured)},
             ${q(report.downloadAllowed)}, ${q(report.status)}, 'content');`,
  );
  report.contents.forEach((entry, position) => {
    const section = typeof entry === "string" ? { title: entry, page: null } : entry;
    sql.push(
      `insert into report_sections (report_id, position, title, page)
       values ((select id from reports where slug = ${q(report.slug)}), ${position}, ${q(section.title)}, ${q(section.page)});`,
    );
  });
}

writeFileSync("seed.sql", sql.join("\n") + "\n");
console.log(`seed.sql written: ${categories.length} categories, ${reports.length} reports.`);
