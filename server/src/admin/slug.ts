// ---------------------------------------------------------------------------
// admin/slug.ts - a page address made from a title (reports and articles).
// ---------------------------------------------------------------------------

// "Zero-Trust Design: Identity" -> "zero-trust-design-identity" (max 80).
export function slugFromTitle(title: string, fallback = "report"): string {
  const slug = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  if (slug.length <= 80) return slug || fallback;
  // Too long: cut at the last whole word before 80 characters.
  const cut = slug.slice(0, 81);
  return cut.slice(0, cut.lastIndexOf("-")) || slug.slice(0, 80);
}

