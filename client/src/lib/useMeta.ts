// ---------------------------------------------------------------------------
// lib/useMeta.ts - keep the tab title and search tags right while browsing.
//
// The server writes the correct <head> for the first page a visitor opens.
// After that React changes pages without reloading, so this hook updates
// the same tags from the same rules (shared/seo.ts) - v1's js/seo.js refresh.
// ---------------------------------------------------------------------------

import { useEffect } from "react";
import { structuredData, type PageMeta } from "../../../shared/seo";

function setMeta(attribute: "name" | "property", key: string, content: string) {
  let element = document.head.querySelector<HTMLMetaElement>(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.content = content;
}

// The public base address, read from the canonical link the server wrote
// (present only when SITE_URL is configured - never invented here).
function siteBase(): string {
  const link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  try {
    return link?.href ? new URL("/", link.href).href : "";
  } catch {
    return "";
  }
}

export function useMeta(meta: PageMeta | null): void {
  useEffect(() => {
    if (!meta) return;
    document.title = meta.title;
    setMeta("name", "description", meta.description);
    setMeta("name", "robots", meta.robots);
    setMeta("property", "og:title", meta.title);
    setMeta("property", "og:description", meta.description);
    setMeta("name", "twitter:title", meta.title);
    setMeta("name", "twitter:description", meta.description);

    const base = siteBase();
    if (base) {
      const canonical = new URL(meta.path.replace(/^\//, ""), base).href;
      document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')!.href = canonical;
      setMeta("property", "og:url", canonical);
    }

    let data = document.getElementById("site-structured-data");
    if (!data) {
      data = document.createElement("script");
      data.setAttribute("type", "application/ld+json");
      data.id = "site-structured-data";
      document.head.appendChild(data);
    }
    data.textContent = JSON.stringify(structuredData(meta, base));
    // Re-run only when the meaning of the page changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [meta?.path, meta?.title, meta?.description, meta?.robots, meta?.type]);
}
