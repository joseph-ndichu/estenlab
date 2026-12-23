// ---------------------------------------------------------------------------
// lib/format.ts - dates and addresses, formatted exactly as v1 did.
// ---------------------------------------------------------------------------

// "18 Feb 2026" (v1's catalog.formatDate).
export function formatDate(value: string): string {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(date);
}

// "just now", "5m ago", "3h ago", "2d ago", then "14 Oct" (v1's news age).
export function age(value: string, now = Date.now()): string {
  const time = Date.parse(value);
  const minutes = Math.max(0, Math.floor((now - time) / 60_000));
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  if (minutes < 1440) return `${Math.floor(minutes / 60)}h ago`;
  const days = Math.floor(minutes / 1440);
  return days < 8 ? `${days}d ago` : new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(new Date(time));
}

// The full date and time shown when hovering over a headline's age.
export function fullDateTime(value: string): string {
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

// Site addresses, in one place.
export const paths = {
  category: (slug: string) => `/research/${slug}`,
  report: (slug: string) => `/reports/${slug}`,
  article: (slug: string) => `/articles/${slug}`,
};

// A site picture's address, or "" when the value is not a plain picture
// under /assets/ (so a bad database value can never point elsewhere).
export function assetPath(value: string | null | undefined): string {
  // eslint-disable-next-line security/detect-unsafe-regex -- linear: parts are split by "/" and ".", one way to match
  if (!value || !/^\/?assets\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*\.(?:jpe?g|png|webp)$/.test(value)) return "";
  return value.startsWith("/") ? value : `/${value}`;
}
