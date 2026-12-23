// ---------------------------------------------------------------------------
// lab/analysis.ts - turn raw DNS records and response headers into findings
// a non-specialist can read.
//
// Pure functions: nothing here touches the network, so every rule is easy to
// test (server/test/lab.test.ts). The network part is lab/probe.ts.
// ---------------------------------------------------------------------------

import { cleanDomain, type EmailVerdict, type Finding } from "../../../shared/lab.js";

// The domain a visitor typed is cleaned by shared/lab.ts (the page uses the
// same rule to show exactly what will be sent).
export { cleanDomain };

// ---- Email: can someone send mail in this domain's name? ---------------------

export type SpfResult = { state: "missing" | "multiple" | "open" | "neutral" | "soft" | "strict"; record: string | null };

export function readSpf(txt: string[]): SpfResult {
  const records = txt.filter((record) => /^v=spf1(\s|$)/i.test(record.trim()));
  if (!records.length) return { state: "missing", record: null };
  if (records.length > 1) return { state: "multiple", record: records.join(" | ") };
  const record = records[0].trim();
  const all = /(?:^|\s)([+\-~?]?)all(?:\s|$)/i.exec(record);
  // A record that hands the decision to another domain is as strict as that
  // domain; we do not chase it, so call it "soft" (present, strength unknown).
  if (!all) return { state: /\bredirect=/i.test(record) ? "soft" : "neutral", record };
  const state = all[1] === "-" ? "strict" : all[1] === "~" ? "soft" : all[1] === "?" ? "neutral" : "open";
  return { state, record };
}

export type DmarcResult = { policy: "missing" | "none" | "quarantine" | "reject"; percent: number; record: string | null };

export function readDmarc(txt: string[]): DmarcResult {
  const record = txt.map((value) => value.trim()).find((value) => /^v=dmarc1\s*(;|$)/i.test(value));
  if (!record) return { policy: "missing", percent: 100, record: null };
  // eslint-disable-next-line security/detect-non-literal-regexp -- name is one of our own DMARC tag names
  const tag = (name: string) => new RegExp(`(?:^|;)\\s*${name}\\s*=\\s*([^;\\s]+)`, "i").exec(record)?.[1]?.toLowerCase();
  const policy = tag("p");
  const percent = Number(tag("pct") ?? 100);
  return {
    policy: policy === "reject" || policy === "quarantine" ? policy : "none",
    percent: Number.isFinite(percent) ? Math.min(100, Math.max(0, percent)) : 100,
    record,
  };
}

export type EmailRecords = { domain: string; mx: string[]; txt: string[]; dmarcTxt: string[]; dmarcFrom: string | null };

export function analyseEmail(records: EmailRecords): { verdict: EmailVerdict; headline: string; findings: Finding[] } {
  const { domain } = records;
  const spf = readSpf(records.txt);
  const dmarc = readDmarc(records.dmarcTxt);
  const findings: Finding[] = [];
  const hasMail = records.mx.length > 0;

  findings.push(
    hasMail
      ? {
          id: "mx",
          label: "Mail servers",
          status: "info",
          summary: `${domain} receives email through ${records.mx.length} mail server${records.mx.length === 1 ? "" : "s"}.`,
          detail: "These are the computers that accept email addressed to this domain. Anyone can look them up.",
          evidence: records.mx.slice(0, 4).join(", "),
        }
      : {
          id: "mx",
          label: "Mail servers",
          status: "info",
          summary: `${domain} does not receive email.`,
          detail:
            "No mail servers are published for this domain. Criminals can still forge its name on email they send, so the two checks below matter anyway.",
        },
  );

  const spfFinding: Record<SpfResult["state"], Omit<Finding, "id" | "label" | "evidence">> = {
    missing: {
      status: "bad",
      summary: "There is no list of who may send email for this domain.",
      detail:
        "SPF is a public list of the servers allowed to send email in a domain's name. Without it, the receiving inbox has nothing to check a forged message against.",
      fix: `Add a TXT record on ${domain} that lists your real mail provider and ends with "-all", for example: v=spf1 include:_spf.google.com -all`,
    },
    multiple: {
      status: "bad",
      summary: "There are two sender lists, so inboxes ignore both.",
      detail: "A domain may publish only one SPF record. With more than one, the check fails and offers no protection.",
      fix: "Merge the SPF records into a single TXT record.",
    },
    open: {
      status: "bad",
      summary: "The sender list says “anyone may send”.",
      detail: "The SPF record ends in “+all”, which approves every server on the internet. It is the same as having no list.",
      fix: "Change “+all” to “-all” after listing your real mail provider.",
    },
    neutral: {
      status: "warn",
      summary: "The sender list exists but gives inboxes no instruction.",
      detail: "The SPF record does not say what to do with mail from servers that are not on it, so forged mail is treated as normal.",
      fix: "End the SPF record with “-all” (reject) once every real sender is listed.",
    },
    soft: {
      status: "warn",
      summary: "The sender list exists, but forged mail is only marked as suspicious.",
      detail:
        "The SPF record ends in “~all”: mail from unlisted servers is accepted but flagged. On its own that rarely stops a forged message; the DMARC rule below decides.",
      fix: "Once you are sure every real sender is listed, change “~all” to “-all”.",
    },
    strict: {
      status: "good",
      summary: "Only listed servers may send email for this domain.",
      detail: "The SPF record ends in “-all”: mail from any server that is not on the list should be refused.",
    },
  };
  findings.push({ id: "spf", label: "Sender list (SPF)", ...spfFinding[spf.state], evidence: spf.record ?? undefined });

  const inherited = records.dmarcFrom && records.dmarcFrom !== domain ? ` (set on ${records.dmarcFrom})` : "";
  const partial = dmarc.percent < 100 ? ` It applies to only ${dmarc.percent}% of mail.` : "";
  const dmarcFinding: Record<DmarcResult["policy"], Omit<Finding, "id" | "label" | "evidence">> = {
    missing: {
      status: "bad",
      summary: "Inboxes are given no instruction for forged mail.",
      detail:
        "DMARC tells Gmail, Outlook and other inboxes what to do when a message claims to be from this domain but fails the checks. With no DMARC record, most of them deliver it.",
      fix: `Add a TXT record on _dmarc.${domain}. Start with: v=DMARC1; p=quarantine; rua=mailto:you@${domain} and move to p=reject after reading the reports.`,
    },
    none: {
      status: "warn",
      summary: `Forged mail is reported, but still delivered${inherited}.`,
      detail:
        "The DMARC rule is “p=none”: watch only. It is the right first step, but until it is raised to quarantine or reject, forged messages still reach inboxes.",
      fix: "After checking the DMARC reports for a few weeks, change p=none to p=quarantine, then p=reject.",
    },
    quarantine: {
      status: dmarc.percent < 100 ? "warn" : "good",
      summary: `Forged mail is sent to the spam folder${inherited}.${partial}`,
      detail: "The DMARC rule is “p=quarantine”. Messages that fail the checks go to spam instead of the inbox.",
      fix: dmarc.percent < 100 ? "Raise pct to 100, then consider p=reject." : "Consider moving to p=reject so forged mail is refused outright.",
    },
    reject: {
      status: dmarc.percent < 100 ? "warn" : "good",
      summary: `Forged mail is refused${inherited}.${partial}`,
      detail: "The DMARC rule is “p=reject”, the strongest setting. Messages that fail the checks are not delivered at all.",
      fix: dmarc.percent < 100 ? "Raise pct to 100 so the rule covers all mail." : undefined,
    },
  };
  findings.push({ id: "dmarc", label: "Forgery rule (DMARC)", ...dmarcFinding[dmarc.policy], evidence: dmarc.record ?? undefined });

  // The verdict follows DMARC: it is the rule inboxes actually enforce.
  const enforced = (dmarc.policy === "reject" || dmarc.policy === "quarantine") && dmarc.percent === 100;
  let verdict: EmailVerdict;
  let headline: string;
  if (enforced) {
    verdict = "protected";
    headline = `Email that pretends to come from ${domain} is ${dmarc.policy === "reject" ? "refused" : "sent to spam"} by major inboxes.`;
  } else if (dmarc.policy !== "missing" || spf.state === "strict") {
    verdict = "partial";
    headline = `Some protection is in place, but a forged email from “someone@${domain}” can still reach many inboxes.`;
  } else {
    verdict = "open";
    headline = `Right now, anyone on the internet can send an email that appears to come from “anyone@${domain}”, and most inboxes will deliver it.`;
  }
  return { verdict, headline, findings };
}

// ---- Website: how well is the front door locked? ------------------------------

export type SiteFacts = {
  host: string;
  protocol: string | null; // "TLSv1.3"
  certificateDaysLeft: number | null;
  certificateIssuer: string | null;
  headers: Record<string, string>; // lower-case names
  cookies: string[]; // raw Set-Cookie lines
};

export function analyseWebsite(facts: SiteFacts): { grade: string; headline: string; findings: Finding[] } {
  const { headers } = facts;
  const findings: Finding[] = [];
  let points = 0; // out of 100

  // Encryption (40 points): the connection itself.
  const days = facts.certificateDaysLeft;
  // protocol is null when the check runs where the TLS version cannot be read
  // (the Cloudflare Worker): the site answered over https, so do not mark it down.
  const unmeasured = facts.protocol === null;
  const modern = unmeasured || facts.protocol === "TLSv1.3" || facts.protocol === "TLSv1.2";
  if (modern) points += 20;
  findings.push({
    id: "tls",
    label: "Encryption",
    status: modern ? "good" : "bad",
    summary: modern ? (unmeasured ? "Visitors can connect over an encrypted (https) connection." : `Visitors connect over modern encryption (${facts.protocol}).`) : `The site uses outdated encryption (${facts.protocol ?? "unknown"}).`,
    detail: "Encryption stops anyone on the same Wi-Fi or network from reading or changing what visitors send and receive.",
    fix: modern ? undefined : "Ask your hosting provider to turn on TLS 1.2 and 1.3 and switch off older versions.",
  });
  if (days !== null) {
    const status = days < 7 ? "bad" : days < 21 ? "warn" : "good";
    points += status === "good" ? 20 : status === "warn" ? 10 : 0;
    findings.push({
      id: "certificate",
      label: "Security certificate",
      status,
      summary:
        status === "good"
          ? `The certificate is valid for another ${days} days.`
          : `The certificate expires in ${days} day${days === 1 ? "" : "s"}. After that, browsers show visitors a full-page warning.`,
      detail: `The certificate proves the site really is ${facts.host}.${facts.certificateIssuer ? ` It was issued by ${facts.certificateIssuer}.` : ""}`,
      fix: status === "good" ? undefined : "Renew the certificate now, and turn on automatic renewal with your host.",
    });
  }

  // "Always use https" (15).
  const hsts = headers["strict-transport-security"];
  const hstsAge = Number(/max-age\s*=\s*"?(\d+)/i.exec(hsts ?? "")?.[1] ?? 0);
  const hstsGood = hstsAge >= 15_552_000; // six months
  points += hstsGood ? 15 : hsts ? 7 : 0;
  findings.push({
    id: "hsts",
    label: "Always-encrypted rule",
    status: hstsGood ? "good" : "warn",
    summary: hstsGood
      ? "Browsers are told to always use the encrypted version of this site."
      : hsts
        ? "The always-encrypted rule is set, but for too short a time."
        : "Browsers are not told to always use the encrypted version.",
    detail:
      "Without this rule (HSTS), someone on a shared network can quietly push a visitor's first connection onto the unencrypted site and read everything.",
    fix: hstsGood ? undefined : "Send the header: Strict-Transport-Security: max-age=31536000; includeSubDomains",
    evidence: hsts,
  });

  // Script rules (15).
  const csp = headers["content-security-policy"];
  points += csp ? 15 : 0;
  findings.push({
    id: "csp",
    label: "Script rules",
    status: csp ? "good" : "warn",
    summary: csp ? "The site tells browsers which scripts are allowed to run." : "Any script that gets into a page is allowed to run.",
    detail:
      "A Content-Security-Policy is a list of trusted script sources. It is the main defence against card-skimming and account-stealing code being injected into pages.",
    fix: csp ? undefined : "Add a Content-Security-Policy header. Start strict (default-src 'self') and allow only what the site needs.",
  });

  // Framing (10).
  const framed = Boolean(headers["x-frame-options"]) || /frame-ancestors/i.test(csp ?? "");
  points += framed ? 10 : 0;
  findings.push({
    id: "framing",
    label: "Clickjacking defence",
    status: framed ? "good" : "warn",
    summary: framed ? "Other websites cannot place this site inside an invisible frame." : "Other websites can load this site inside an invisible frame.",
    detail: "Attackers overlay a hidden copy of a site on their own page so that a visitor's clicks land on buttons they cannot see.",
    fix: framed ? undefined : "Send the header: X-Frame-Options: DENY (or CSP frame-ancestors 'none').",
  });

  // File-type guessing (5) and referrer (5).
  const nosniff = /nosniff/i.test(headers["x-content-type-options"] ?? "");
  points += nosniff ? 5 : 0;
  findings.push({
    id: "nosniff",
    label: "File-type guessing",
    status: nosniff ? "good" : "warn",
    summary: nosniff ? "Browsers are told not to guess file types." : "Browsers may guess file types, which can turn an upload into a running script.",
    detail: "One short header closes an old trick where a harmless-looking file is treated as code.",
    fix: nosniff ? undefined : "Send the header: X-Content-Type-Options: nosniff",
  });
  const referrer = headers["referrer-policy"];
  points += referrer ? 5 : 0;
  findings.push({
    id: "referrer",
    label: "Link privacy",
    status: referrer ? "good" : "warn",
    summary: referrer ? "The site limits what it tells other sites about its visitors' clicks." : "Full page addresses may be passed to other sites when visitors click links.",
    detail: "Page addresses can contain names, searches or reset tokens. A referrer policy keeps them from leaking to third parties.",
    fix: referrer ? undefined : "Send the header: Referrer-Policy: strict-origin-when-cross-origin",
  });

  // Software versions on show (5).
  const banner = [headers["server"], headers["x-powered-by"]].filter(Boolean).join(", ");
  const versioned = /\d+\.\d+/.test(banner);
  points += versioned ? 0 : 5;
  findings.push({
    id: "banner",
    label: "Software on show",
    status: versioned ? "warn" : "good",
    summary: versioned ? `The site announces the exact software it runs: ${banner}.` : "The site does not announce exact software versions.",
    detail: "Version numbers let an attacker look up the known weaknesses for that exact release instead of guessing.",
    fix: versioned ? "Hide version numbers in the web server's settings (for example: server_tokens off; in nginx)." : undefined,
  });

  // Cookies (5), only when the page sets any.
  if (facts.cookies.length) {
    const weak = facts.cookies.filter((cookie) => !/;\s*secure/i.test(cookie) || !/;\s*httponly/i.test(cookie)).length;
    points += weak ? 0 : 5;
    findings.push({
      id: "cookies",
      label: "Cookies",
      status: weak ? "warn" : "good",
      summary: weak
        ? `${weak} of ${facts.cookies.length} cookie${facts.cookies.length === 1 ? "" : "s"} set on the first page can be read by scripts or sent without encryption.`
        : "Cookies set on the first page are locked down.",
      detail: "Login cookies should be marked Secure (encrypted connections only) and HttpOnly (hidden from scripts).",
      fix: weak ? "Add the Secure and HttpOnly flags (and SameSite=Lax or Strict) to session cookies." : undefined,
    });
  } else points += 5;

  const grade = points >= 90 ? "A" : points >= 75 ? "B" : points >= 60 ? "C" : points >= 45 ? "D" : "F";
  const open = findings.filter((finding) => finding.status === "warn" || finding.status === "bad").length;
  const headline = open
    ? `${facts.host} is missing ${open} of the standard protections a browser can be asked to enforce.`
    : `${facts.host} asks browsers to enforce every standard protection we check.`;
  return { grade, headline, findings };
}
