// ---------------------------------------------------------------------------
// lab/probe.ts - the Security Lab's two outside look-ups for a domain.
//
//   lookUpEmail   public DNS records only (MX, SPF, DMARC). No connection is
//                 ever made to the domain's own servers.
//   lookUpSite    ONE https request for the front page, port 443 only, to
//                 read the certificate and the response headers. The body is
//                 never downloaded.
//
// This is the one place where a visitor chooses a host the server contacts,
// so the same guards as the news engine apply (news/safeFetch.ts):
//   * the name must be a public domain name (analysis.cleanDomain), never an
//     IP address or a private-network name
//   * the address is checked at connect time: private, loopback and
//     link-local addresses are refused (stops DNS-rebinding)
//   * a redirect is followed once, and only to the same domain
//   * short time limits; results are remembered for five minutes, so the lab
//     cannot be used to send a stream of requests at someone else's site
// ---------------------------------------------------------------------------

import { Resolver } from "node:dns/promises";
import https from "node:https";
import type { TLSSocket } from "node:tls";
import { publicOnlyLookup } from "../news/safeFetch.js";
import type { EmailRecords, SiteFacts } from "./analysis.js";

const USER_AGENT = "EstenLabSecurityLab/2.0 (header check requested by a visitor)";
const SITE_TIMEOUT_MS = 6_000;

// ---- DNS ----------------------------------------------------------------------

const MISSING = new Set(["ENODATA", "ENOTFOUND", "ENOENT", "NXDOMAIN"]);

// Returns [] when the record does not exist; throws on a real DNS failure.
async function records<T>(lookup: () => Promise<T[]>): Promise<{ found: T[]; exists: boolean }> {
  try {
    return { found: await lookup(), exists: true };
  } catch (error) {
    const code = (error as { code?: string }).code ?? "";
    if (MISSING.has(code)) return { found: [], exists: code === "ENODATA" };
    throw error;
  }
}

export class UnknownDomainError extends Error {}

export async function lookUpEmail(domain: string): Promise<EmailRecords> {
  const resolver = new Resolver({ timeout: 2_500, tries: 2 });
  const txtOf = (name: string) => records(() => resolver.resolveTxt(name)).then((result) => ({ ...result, found: result.found.map((parts) => parts.join("")) }));

  const [mx, txt, ns, a] = await Promise.all([
    records(() => resolver.resolveMx(domain)),
    txtOf(domain),
    records(() => resolver.resolveNs(domain)),
    records(() => resolver.resolve4(domain)),
  ]);
  if (![mx, txt, ns, a].some((result) => result.exists)) throw new UnknownDomainError(domain);

  // DMARC lives on _dmarc.<domain>. A subdomain without its own record
  // inherits its parent's, so walk up (never as far as a bare ending like "ke").
  const labels = domain.split(".");
  let dmarcTxt: string[] = [];
  let dmarcFrom: string | null = null;
  for (let start = 0; start <= labels.length - 2 && start < 3; start++) {
    const parent = labels.slice(start).join(".");
    const found = (await txtOf(`_dmarc.${parent}`)).found.filter((record) => /^v=dmarc1/i.test(record.trim()));
    if (found.length) {
      dmarcTxt = found;
      dmarcFrom = parent;
      break;
    }
  }

  return {
    domain,
    // A "null MX" (a single dot) is the official way to say "no email here".
    mx: mx.found
      .sort((first, second) => first.priority - second.priority)
      .map((entry) => entry.exchange)
      .filter((exchange) => exchange && exchange !== "."),
    txt: txt.found,
    dmarcTxt,
    dmarcFrom,
  };
}

// ---- The website --------------------------------------------------------------

type Response = { status: number; location: string; facts: SiteFacts };

function getFrontPage(host: string): Promise<Response> {
  return new Promise((resolve, reject) => {
    const request = https.request(
      { host, port: 443, path: "/", method: "GET", servername: host, lookup: publicOnlyLookup, agent: false,
        headers: { "user-agent": USER_AGENT, accept: "text/html,*/*;q=0.5", "accept-encoding": "identity" } },
      (response) => {
        const socket = response.socket as TLSSocket;
        const certificate = socket.getPeerCertificate?.();
        const expires = certificate?.valid_to ? Date.parse(certificate.valid_to) : NaN;
        const headers: Record<string, string> = {};
        for (const [name, value] of Object.entries(response.headers)) {
          if (name !== "set-cookie" && value !== undefined) headers[name] = (Array.isArray(value) ? value.join(", ") : value).slice(0, 2_000);
        }
        const issuer = certificate?.issuer?.O ?? certificate?.issuer?.CN;
        resolve({
          status: response.statusCode ?? 0,
          location: String(response.headers.location ?? ""),
          facts: {
            host,
            protocol: socket.getProtocol?.() ?? null,
            certificateDaysLeft: Number.isFinite(expires) ? Math.floor((expires - Date.now()) / 86_400_000) : null,
            certificateIssuer: issuer ? String(Array.isArray(issuer) ? issuer[0] : issuer).slice(0, 80) : null,
            headers,
            cookies: (response.headers["set-cookie"] ?? []).slice(0, 20).map((cookie) => cookie.slice(0, 500)),
          },
        });
        response.destroy(); // headers only: the page itself is never read
      },
    );
    const timer = setTimeout(() => request.destroy(new Error("timed out")), SITE_TIMEOUT_MS);
    request.on("close", () => clearTimeout(timer));
    request.on("error", reject);
    request.end();
  });
}

// Why the front page could not be read, in words a visitor can act on.
function explain(error: unknown): string {
  const code = String((error as { code?: string }).code ?? "");
  const message = error instanceof Error ? error.message : "";
  if (code === "CERT_HAS_EXPIRED") return "Its security certificate has expired, so browsers show visitors a full-page warning.";
  if (code === "ERR_TLS_CERT_ALTNAME_INVALID") return "Its security certificate belongs to a different name, so browsers show visitors a warning.";
  if (code.includes("SELF_SIGNED") || code.includes("UNABLE_TO_VERIFY") || code.includes("CERT_"))
    return "Its security certificate is not trusted by browsers, so visitors see a full-page warning.";
  if (code === "ENOTFOUND" || code === "EAI_AGAIN") return "There is no website at this name.";
  if (code === "ECONNREFUSED") return "Nothing answers on the encrypted (https) port: the site may only work without encryption.";
  if (message.includes("timed out")) return "It did not answer in time.";
  if (message.includes("non-public")) return "This name does not point to a public website.";
  return "It could not be reached over an encrypted connection.";
}

export type SiteLookup = { ok: true; facts: SiteFacts } | { ok: false; host: string; reason: string };

export async function lookUpSite(domain: string): Promise<SiteLookup> {
  const sameSite = (host: string) => host === domain || host.endsWith(`.${domain}`);
  let first: Response;
  let host = domain;
  try {
    first = await getFrontPage(host);
  } catch (error) {
    // Many sites live on www only.
    if (domain.startsWith("www.")) return { ok: false, host, reason: explain(error) };
    host = `www.${domain}`;
    try {
      first = await getFrontPage(host);
    } catch {
      return { ok: false, host: domain, reason: explain(error) };
    }
  }

  // One hop, same domain, https on the normal port: e.g. example.com -> www.example.com.
  if (first.status >= 300 && first.status < 400 && first.location) {
    try {
      const target = new URL(first.location, `https://${host}/`);
      const next = target.hostname.toLowerCase();
      if (target.protocol === "https:" && (!target.port || target.port === "443") && next !== host && sameSite(next)) {
        return { ok: true, facts: (await getFrontPage(next)).facts };
      }
    } catch {
      // An unreadable redirect: judge the first answer.
    }
  }
  return { ok: true, facts: first.facts };
}
