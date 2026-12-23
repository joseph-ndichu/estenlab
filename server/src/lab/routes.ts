// ---------------------------------------------------------------------------
// lab/routes.ts - the Security Lab's API (the /lab page).
//
//   GET /api/lab/me                what this server can see about the caller
//   GET /api/lab/pwned?prefix=5HEX leaked-password look-up (k-anonymity)
//   GET /api/lab/domain?name=...   email-forgery and website check-up
//
// Privacy rules for this file:
//   * Nothing is stored. No database is touched at all.
//   * Inputs travel in the query string, which the request log never records
//     (http/middleware.ts logs the path only).
//   * A password never reaches this server. The browser hashes it and sends
//     only the first 5 characters of the hash; hundreds of different
//     passwords share every such prefix, and the browser does the matching.
// ---------------------------------------------------------------------------

import { Router } from "express";
import { z } from "zod";
import type { DomainReport, LabConnection } from "../../../shared/lab.js";
import { HttpError } from "../http/errors.js";
import { describeError, log } from "../http/logger.js";
import { rateLimit, validate } from "../http/middleware.js";
import { isPublicAddress, safeFetch } from "../news/safeFetch.js";
import { analyseEmail, analyseWebsite, cleanDomain } from "./analysis.js";
import { lookUpEmail, lookUpSite, UnknownDomainError } from "./probe.js";

export const labRouter = Router();

// ---- What the server sees ---------------------------------------------------------

labRouter.get("/lab/me", rateLimit(30), (req, res) => {
  const header = (name: string) => String(req.headers[name] ?? "").slice(0, 400);
  const ip = (req.ip ?? "").replace(/^::ffff:/, "");
  const body: LabConnection = {
    ip,
    ipIsPublic: isPublicAddress(ip),
    userAgent: header("user-agent"),
    languages: header("accept-language"),
    doNotTrack: header("dnt") === "1",
    globalPrivacyControl: header("sec-gpc") === "1",
    encrypted: req.secure,
  };
  res.json(body);
});

// ---- Leaked passwords ---------------------------------------------------------------
// Have I Been Pwned's "range" service: we forward the 5-character prefix and
// hand back its list of hash endings. The only host this can ever contact:
const PWNED_HOST = "api.pwnedpasswords.com";

const pwnedQuery = z.object({ prefix: z.string().regex(/^[0-9A-Fa-f]{5}$/, "must be 5 hash characters") });

labRouter.get("/lab/pwned", rateLimit(30), validate("query", pwnedQuery), async (_req, res) => {
  const { prefix } = res.locals.input as z.infer<typeof pwnedQuery>;
  let text: string;
  try {
    const result = await safeFetch(`https://${PWNED_HOST}/range/${prefix.toUpperCase()}`, [PWNED_HOST], {
      timeoutMs: 8_000,
      maxBytes: 600_000,
      accept: "text/plain",
    });
    text = result.body.toString("utf8");
  } catch (error) {
    log("warn", "leaked-password service unavailable", { error: describeError(error) });
    throw new HttpError(503, "The leaked-password list could not be reached. Please try again in a moment.", "pwned_unavailable");
  }
  // Each line is "<35 hash characters>:<times seen>". Anything else is dropped.
  const lines = text.split(/\r?\n/).filter((line) => /^[0-9A-F]{35}:\d{1,12}$/.test(line));
  res.type("text/plain").send(lines.join("\n"));
});

// ---- Domain check-up -----------------------------------------------------------------

const domainQuery = z.object({ name: z.string().min(1).max(320) });

// Results are kept for five minutes so repeat checks do not repeat the
// outside requests. Small and bounded.
const CACHE_MS = 5 * 60_000;
const CACHE_MAX = 300;
const cache = new Map<string, { at: number; report: DomainReport }>();

labRouter.get("/lab/domain", rateLimit(12), validate("query", domainQuery), async (_req, res) => {
  const domain = cleanDomain((res.locals.input as z.infer<typeof domainQuery>).name);
  if (!domain) throw new HttpError(400, "That does not look like a domain name. Try something like example.co.ke.", "invalid_domain");

  const cached = cache.get(domain);
  if (cached && Date.now() - cached.at < CACHE_MS) return void res.json(cached.report);

  let emailRecords;
  try {
    emailRecords = await lookUpEmail(domain);
  } catch (error) {
    if (error instanceof UnknownDomainError) throw new HttpError(404, `We could not find the domain ${domain}. Check the spelling.`, "unknown_domain");
    log("warn", "lab DNS look-up failed", { error: describeError(error) });
    throw new HttpError(503, "The domain's records could not be read just now. Please try again.", "dns_unavailable");
  }

  const site = await lookUpSite(domain);
  const report: DomainReport = {
    domain,
    email: analyseEmail(emailRecords),
    website: site.ok
      ? { reachable: true, host: site.facts.host, ...analyseWebsite(site.facts) }
      : { reachable: false, host: site.host, grade: null, headline: site.reason, findings: [] },
  };

  if (cache.size >= CACHE_MAX) cache.delete(cache.keys().next().value as string);
  cache.set(domain, { at: Date.now(), report });
  res.json(report);
});
