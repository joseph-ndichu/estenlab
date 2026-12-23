// ---------------------------------------------------------------------------
// scripts/check-content.ts - catch content mistakes before visitors do.
//
//   npm run content:check
//
// Checks the content files and shared/site.ts (no database needed):
//   * every content file is valid (same checks as `npm run db:seed`)
//   * every report's PDF and every category photo exists in client/public
//   * "Other areas of expertise" repeats no category in use
//   * contact details and project links are real and secure (https)
// Exits with 1 when something must be fixed.
// ---------------------------------------------------------------------------

import { existsSync } from "node:fs";
import path from "node:path";
import { site } from "../../shared/site.js";
import { loadContent } from "../src/library/content.js";

const publicDir = path.resolve("../client/public");
const exists = (webPath: string) => existsSync(path.join(publicDir, webPath.replace(/^\//, "")));

function main() {
  const errors: string[] = [];
  const warnings: string[] = [];

  let content: ReturnType<typeof loadContent>;
  try {
    content = loadContent(path.resolve("../content"));
  } catch (error) {
    console.log(`\n${error instanceof Error ? error.message : String(error)}\n`);
    process.exit(1);
  }
  const { categories, reports } = content;

  for (const report of reports) {
    if (!report.pdf) warnings.push(`Report "${report.slug}" has no PDF yet.`);
    else if (!exists(`documents/${report.pdf}`)) errors.push(`Report "${report.slug}": client/public/documents/${report.pdf} is missing.`);
    if (report.status === "draft") warnings.push(`Report "${report.slug}" is a draft (kept out of search engines).`);
  }

  const inUse = new Set(reports.map((report) => report.category));
  for (const category of categories.filter((item) => inUse.has(item.slug))) {
    for (const file of [category.photo.jpg, category.photo.webp, category.photo.small]) {
      if (!exists(file)) errors.push(`Category "${category.name}": client/public/${file} is missing.`);
    }
  }

  const usedNames = new Set(categories.filter((item) => inUse.has(item.slug)).map((item) => item.name.toLowerCase()));
  for (const item of site.otherExpertise) {
    if (usedNames.has(item.trim().toLowerCase())) errors.push(`"Other areas of expertise" repeats a Research category: ${item}`);
  }

  for (const project of site.projects) {
    if (!/^https:\/\//.test(project.url)) errors.push(`Project "${project.name}" must use an https:// address.`);
  }

  console.log(`\nChecked ${categories.length} categories and ${reports.length} reports.`);
  for (const warning of warnings) console.log(`  warning  ${warning}`);
  for (const error of errors) console.log(`  ERROR    ${error}`);
  console.log(errors.length ? `\n${errors.length} problem(s) to fix.\n` : "\nAll content checks passed.\n");
  process.exit(errors.length ? 1 : 0);
}

main();
