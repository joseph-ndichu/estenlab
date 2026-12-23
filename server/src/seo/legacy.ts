// ---------------------------------------------------------------------------
// seo/legacy.ts - every v1 address keeps working.
//
// v1 pages were static files, served both with and without ".html"
// (Cloudflare's auto-trailing-slash): /about.html and /about,
// /research-network-security.html and /research-network-security, and
// query-based pages like document.html?doc=... Each gets a permanent (301)
// redirect to its new address, so bookmarks, shared links and search
// rankings carry over. v1's file paths (/assets/..., /documents/...) are
// unchanged, so they need no redirect.
// ---------------------------------------------------------------------------

// eslint-disable-next-line security/detect-unsafe-regex -- linear: each repeat must start with "-", so only one way to match
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DESKS = new Set(["cyber", "tech", "kenya"]); // the News page maps cyber/tech to Global Updates

// The rule v1's build tool used to turn a category name into a slug.
export function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function legacyRedirect(pathname: string, search: URLSearchParams): string | null {
  // Accept "/news.html" and "/news" style names for the old fixed pages.
  const page = pathname.replace(/\.html$/, "");

  if (pathname === "/index.html" || pathname === "/index") return "/";
  if (pathname === "/404.html") return "/";

  if (pathname === "/research.html") {
    const category = search.get("category");
    if (category && SLUG.test(slugify(category))) return `/research/${slugify(category)}`;
    return "/research"; // the Research page lists categories; it has no search
  }
  if (pathname === "/news.html") {
    const desk = search.get("desk");
    return desk && DESKS.has(desk) ? `/news?desk=${desk}` : "/news";
  }
  // v1's Articles page address.
  if (pathname === "/articles.html") return "/articles";
  // The About page became Contact (which now holds the About content).
  if (pathname === "/about.html" || pathname === "/about") return "/contact";

  if (page === "/category") {
    const slug = slugify(search.get("category") ?? "");
    const q = search.get("q")?.trim().slice(0, 100);
    if (!SLUG.test(slug)) return "/research";
    return q ? `/research/${slug}?${new URLSearchParams({ q })}` : `/research/${slug}`;
  }
  if (page === "/document") {
    const doc = (search.get("doc") ?? "").toLowerCase();
    return SLUG.test(doc) ? `/reports/${doc}` : "/research";
  }

  // v1's generated pages, with or without ".html".
  let match = /^\/research-([a-z0-9-]+)$/.exec(page);
  if (match && SLUG.test(match[1])) {
    const q = search.get("q")?.trim().slice(0, 100);
    return q ? `/research/${match[1]}?${new URLSearchParams({ q })}` : `/research/${match[1]}`;
  }
  match = /^\/report-([a-z0-9-]+)$/.exec(page);
  if (match && SLUG.test(match[1])) return `/reports/${match[1]}`;

  return null;
}
