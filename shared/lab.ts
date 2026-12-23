// ---------------------------------------------------------------------------
// shared/lab.ts - the shapes the Security Lab's API sends to the browser.
//
// Used by the server (server/src/lab) and the page (client/src/lab), so the
// two can never disagree. No browser-only or Node-only code.
// ---------------------------------------------------------------------------

// What the server can see about one request. Sent straight back to the
// visitor who made it; never stored.
export type LabConnection = {
  ip: string;
  ipIsPublic: boolean; // false on a home/office network address or this computer
  userAgent: string;
  languages: string; // the raw Accept-Language header
  doNotTrack: boolean;
  globalPrivacyControl: boolean;
  encrypted: boolean; // the request arrived over https
};

export type FindingStatus = "good" | "warn" | "bad" | "info";

// One line of a check-up: what we found, what it means, how to fix it.
export type Finding = {
  id: string;
  label: string;
  status: FindingStatus;
  summary: string;
  detail: string;
  fix?: string;
  evidence?: string; // the raw record or header, for whoever fixes it
};

export type EmailVerdict = "open" | "partial" | "protected" | "no-mail";

export type DomainReport = {
  domain: string;
  email: { verdict: EmailVerdict; headline: string; findings: Finding[] };
  website: { reachable: boolean; host: string; grade: string | null; headline: string; findings: Finding[] };
};

// ---- The domain a visitor typed ---------------------------------------------

// Names that only mean something inside a private network: never looked up.
const PRIVATE_SUFFIXES = [".local", ".localhost", ".internal", ".lan", ".home", ".corp", ".intranet", ".test", ".invalid", ".example", ".onion", ".arpa"];

// Accepts "example.co.ke", "someone@example.co.ke" or "https://example.co.ke/page"
// and returns the bare domain, or null if it is not a public domain name.
// IP addresses are refused (the last label must start with a letter).
export function cleanDomain(input: string): string | null {
  let text = input.trim().toLowerCase();
  if (!text || text.length > 320) return null;
  text = text.replace(/^[a-z][a-z0-9+.-]*:\/\//, ""); // https://
  text = text.split(/[/?#]/)[0];
  if (text.includes("@")) text = text.slice(text.lastIndexOf("@") + 1);
  text = text.replace(/:\d+$/, "").replace(/\.$/, "");
  if (text.length < 4 || text.length > 253) return null;
  if (!/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{0,61}[a-z0-9]$/.test(text)) return null;
  if (PRIVATE_SUFFIXES.some((suffix) => text.endsWith(suffix))) return null;
  return text;
}
