// The Security Lab's rules: which domains may be looked up, and how DNS
// records and response headers become findings. No network, no database.

import { describe, expect, it } from "vitest";
import { analyseEmail, analyseWebsite, cleanDomain, readDmarc, readSpf, type SiteFacts } from "../src/lab/analysis.js";

describe("cleanDomain", () => {
  it("takes the domain out of an email address or a web address", () => {
    expect(cleanDomain("Someone@Example.co.ke")).toBe("example.co.ke");
    expect(cleanDomain("https://www.example.com/path?x=1")).toBe("www.example.com");
    expect(cleanDomain(" example.org. ")).toBe("example.org");
    expect(cleanDomain("example.com:8443")).toBe("example.com");
  });
  it("refuses IP addresses, single names and private-network names", () => {
    for (const bad of ["127.0.0.1", "10.0.0.5", "169.254.169.254", "localhost", "printer.local", "db.internal", "[::1]", "a b.com", "", "x@", "-bad-.com", "http://2130706433"]) {
      expect(cleanDomain(bad), bad).toBeNull();
    }
  });
});

describe("email forgery rules", () => {
  it("reads the strength of an SPF record", () => {
    expect(readSpf([]).state).toBe("missing");
    expect(readSpf(["google-site-verification=abc", "v=spf1 include:_spf.google.com -all"]).state).toBe("strict");
    expect(readSpf(["v=spf1 include:_spf.google.com ~all"]).state).toBe("soft");
    expect(readSpf(["v=spf1 +all"]).state).toBe("open");
    expect(readSpf(["v=spf1 all"]).state).toBe("open");
    expect(readSpf(["v=spf1 a mx"]).state).toBe("neutral");
    expect(readSpf(["v=spf1 -all", "v=spf1 ~all"]).state).toBe("multiple");
  });
  it("reads the DMARC policy and its percentage", () => {
    expect(readDmarc([]).policy).toBe("missing");
    expect(readDmarc(["v=DMARC1; p=reject; rua=mailto:a@example.com"]).policy).toBe("reject");
    expect(readDmarc(["v=DMARC1;p=quarantine;pct=50"])).toMatchObject({ policy: "quarantine", percent: 50 });
    expect(readDmarc(["v=DMARC1; p=none; sp=reject"]).policy).toBe("none");
  });
  const records = (txt: string[], dmarcTxt: string[]) => ({ domain: "example.co.ke", mx: ["mx.example.co.ke"], txt, dmarcTxt, dmarcFrom: dmarcTxt.length ? "example.co.ke" : null });
  it("gives an honest verdict", () => {
    expect(analyseEmail(records([], [])).verdict).toBe("open");
    expect(analyseEmail(records(["v=spf1 ~all"], [])).verdict).toBe("open");
    expect(analyseEmail(records(["v=spf1 -all"], ["v=DMARC1; p=none"])).verdict).toBe("partial");
    expect(analyseEmail(records(["v=spf1 -all"], ["v=DMARC1; p=reject; pct=20"])).verdict).toBe("partial");
    expect(analyseEmail(records(["v=spf1 -all"], ["v=DMARC1; p=reject"])).verdict).toBe("protected");
  });
  it("explains every problem and offers a fix", () => {
    for (const finding of analyseEmail(records([], [])).findings) {
      expect(finding.summary.length).toBeGreaterThan(10);
      if (finding.status === "bad") expect(finding.fix).toBeTruthy();
    }
  });
});

describe("website rules", () => {
  const facts = (headers: Record<string, string>, extra: Partial<SiteFacts> = {}): SiteFacts => ({
    host: "example.co.ke", protocol: "TLSv1.3", certificateDaysLeft: 60, certificateIssuer: "Let's Encrypt", headers, cookies: [], ...extra,
  });
  it("gives a locked-down site an A and a bare one a poor grade", () => {
    const strong = analyseWebsite(
      facts({
        "strict-transport-security": "max-age=31536000; includeSubDomains",
        "content-security-policy": "default-src 'self'; frame-ancestors 'none'",
        "x-content-type-options": "nosniff",
        "referrer-policy": "same-origin",
      }),
    );
    expect(strong.grade).toBe("A");
    expect(strong.findings.every((finding) => finding.status === "good")).toBe(true);
    const bare = analyseWebsite(facts({ server: "Apache/2.4.41 (Ubuntu)" }, { cookies: ["sid=1; Path=/"] }));
    expect(["D", "F"]).toContain(bare.grade);
    expect(bare.findings.find((finding) => finding.id === "banner")?.status).toBe("warn");
    expect(bare.findings.find((finding) => finding.id === "cookies")?.status).toBe("warn");
  });
  it("warns before a certificate expires", () => {
    const status = (days: number) => analyseWebsite(facts({}, { certificateDaysLeft: days })).findings.find((finding) => finding.id === "certificate")?.status;
    expect(status(90)).toBe("good");
    expect(status(14)).toBe("warn");
    expect(status(2)).toBe("bad");
  });
});
