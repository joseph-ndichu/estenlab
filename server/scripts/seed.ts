// ---------------------------------------------------------------------------
// scripts/seed.ts - load the library from the content files.
//
//   npm run db:seed
//
// Reads content/categories.json and content/reports/*.json, checks them,
// and makes the database match them exactly, in one transaction:
//   * new and changed categories and reports are written
//   * a report whose file was deleted is removed from the library
//   * each report's table of contents is replaced as a whole
//   * reports uploaded on the admin page (/admin) are left exactly as they are
// A mistake in any file stops everything and changes nothing.
// Uses OWNER_DATABASE_URL.
// ---------------------------------------------------------------------------

import path from "node:path";
import pg from "pg";
import { loadContent } from "../src/library/content.js";
import { loadEnv, requireEnv } from "./prompt.js";

loadEnv();

async function main() {
  const { categories, reports } = loadContent(path.resolve("../content"));
  const client = new pg.Client({
    connectionString: requireEnv("OWNER_DATABASE_URL", "Run `npm run db:setup` first; it writes server/.env."),
  });
  await client.connect();

  try {
    await client.query("begin");

    // Categories, in file order (that order is the order on the site).
    for (const [index, category] of categories.entries()) {
      await client.query(
        `insert into categories (slug, name, description, sort_order, photo_src, photo_webp, photo_small,
                                 photo_width, photo_height, photo_small_width, photo_alt)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         on conflict (slug) do update set name = excluded.name, description = excluded.description,
           sort_order = excluded.sort_order, photo_src = excluded.photo_src, photo_webp = excluded.photo_webp,
           photo_small = excluded.photo_small, photo_width = excluded.photo_width,
           photo_height = excluded.photo_height, photo_small_width = excluded.photo_small_width,
           photo_alt = excluded.photo_alt`,
        [category.slug, category.name, category.description, index + 1, category.photo.jpg, category.photo.webp,
          category.photo.small, category.photo.width, category.photo.height, category.photo.smallWidth, category.photo.alt],
      );
    }

    // Reports, with their tables of contents.
    for (const report of reports) {
      const { rows } = await client.query<{ id: number }>(
        `insert into reports (slug, title, subtitle, abstract, author, published_on, category_id, document_type,
                              keywords, tools, pdf_path, featured, download_allowed, status)
         values ($1, $2, $3, $4, $5, $6, (select id from categories where slug = $7), $8, $9, $10, $11, $12, $13, $14)
         on conflict (slug) do update set title = excluded.title, subtitle = excluded.subtitle,
           abstract = excluded.abstract, author = excluded.author, published_on = excluded.published_on,
           category_id = excluded.category_id, document_type = excluded.document_type,
           keywords = excluded.keywords, tools = excluded.tools, pdf_path = excluded.pdf_path,
           featured = excluded.featured,
           download_allowed = excluded.download_allowed, status = excluded.status
         where reports.source = 'content'
         returning id`,
        [report.slug, report.title, report.subtitle, report.abstract, report.author, report.published, report.category,
          report.type, report.keywords, report.tools, report.pdf ? `/documents/${report.pdf}` : null,
          report.featured, report.downloadAllowed, report.status],
      );
      // No row back: a report with this slug was uploaded on the admin page.
      if (!rows.length) {
        throw new Error(`reports/${report.slug}.json: a report with this slug was uploaded on the admin page. Rename the file's slug.`);
      }
      const reportId = rows[0].id;
      await client.query("delete from report_sections where report_id = $1", [reportId]);
      for (const [position, entry] of report.contents.entries()) {
        const section = typeof entry === "string" ? { title: entry, page: null } : entry;
        await client.query("insert into report_sections (report_id, position, title, page) values ($1, $2, $3, $4)", [
          reportId, position, section.title, section.page,
        ]);
      }
    }

    // A report or category whose file is gone leaves the library too.
    // Reports uploaded on the admin page are never touched here.
    const removedReports = await client.query(
      "delete from reports where source = 'content' and slug <> all($1::text[])",
      [reports.map((report) => report.slug)],
    );
    const removedCategories = await client.query(
      `delete from categories c where c.slug <> all($1::text[])
          and not exists (select 1 from reports r where r.category_id = c.id)`,
      [categories.map((category) => category.slug)],
    );

    await client.query("commit");
    console.log(`Library loaded: ${categories.length} categories, ${reports.length} reports.`);
    if (removedReports.rowCount) console.log(`  removed ${removedReports.rowCount} report(s) whose file was deleted`);
    if (removedCategories.rowCount) console.log(`  removed ${removedCategories.rowCount} category(ies) no longer listed`);
    console.log("Next: npm run content:check");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
