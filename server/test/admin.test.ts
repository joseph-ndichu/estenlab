// The admin page's safety rules: passwords, uploads, addresses and
// cross-site protection. No database needed.

import type { AddressInfo } from "node:net";
import { deflateSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hashPassword, passwordProblem, verifyPassword } from "../src/admin/passwords.js";
import { slugFromTitle } from "../src/admin/routes.js";
import { pdfProblem } from "../src/admin/uploads.js";
import { createApp } from "../src/app.js";
import { closePools } from "../src/db.js";

describe("passwords", () => {
  it("are stored as salted scrypt hashes and checked correctly", async () => {
    const hash = await hashPassword("correct horse battery staple");
    expect(hash).toMatch(/^scrypt\$131072\$8\$1\$/); // OWASP: N=2^17, r=8, p=1
    expect(hash).not.toContain("correct horse");
    expect(await verifyPassword("correct horse battery staple", hash)).toBe(true);
    expect(await verifyPassword("wrong password entirely", hash)).toBe(false);
    // The same password gives a different hash each time (random salt).
    expect(await hashPassword("correct horse battery staple")).not.toBe(hash);
  });
  it("still accepts hashes made at the old strength (N=2^15)", async () => {
    const { scryptSync } = await import("node:crypto");
    const salt = Buffer.from("0123456789abcdef");
    const key = scryptSync("an older passphrase", salt, 64, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
    const old = ["scrypt", 2 ** 15, 8, 1, salt.toString("base64"), key.toString("base64")].join("$");
    expect(await verifyPassword("an older passphrase", old)).toBe(true);
    expect(await verifyPassword("not the passphrase", old)).toBe(false);
  });
  it("refuses stored hashes with damaged or extreme settings, without running them", async () => {
    for (const bad of ["scrypt$1073741824$8$1$c2FsdA==$aGFzaA==", "scrypt$100000$8$1$c2FsdA==$aGFzaA==", "scrypt$x$8$1$c2FsdA==$aGFzaA==", "md5$1$2$3$4$5"]) {
      expect(await verifyPassword("anything at all here", bad)).toBe(false);
    }
  });
  it("gives correct answers when many sign-ins arrive at once", async () => {
    const hash = await hashPassword("parallel passphrase test");
    const results = await Promise.all(
      Array.from({ length: 5 }, (_, index) => verifyPassword(index % 2 ? "wrong guess number" : "parallel passphrase test", hash)),
    );
    expect(results).toEqual([true, false, true, false, true]);
  });
  it("must be at least 12 characters", () => {
    expect(passwordProblem("short")).toMatch(/12/);
    expect(passwordProblem("a much longer passphrase")).toBeNull();
  });
});

describe("uploaded PDFs", () => {
  const pdf = (body: string) => Buffer.from(`%PDF-1.7\n${body}\n${"x".repeat(80)}\n%%EOF\n`, "latin1");
  const objStm = (inner: string) => {
    const data = deflateSync(Buffer.from(inner, "latin1"));
    const head = Buffer.from(`4 0 obj << /Type /ObjStm /N 1 /Filter /FlateDecode /Length ${data.length} >>\nstream\n`, "latin1");
    return pdf(Buffer.concat([head, data, Buffer.from("\nendstream endobj", "latin1")]).toString("latin1"));
  };
  it("accepts a plain PDF", () => expect(pdfProblem(pdf("1 0 obj << /Type /Catalog >> endobj"))).toBeNull());
  it.each([
    ["a file that is not a PDF", Buffer.from(`<html><script>alert(1)</script>${"x".repeat(80)}</html>`)],
    ["an incomplete PDF", Buffer.from(`%PDF-1.7\n${"x".repeat(100)}`)],
    ["a PDF with JavaScript", pdf("<< /S /JavaScript /JS (app.alert(1)) >>")],
    ["a PDF with a launch action", pdf("<< /S /Launch /F (cmd.exe) >>")],
    ["a PDF with an embedded file", pdf("<< /EmbeddedFiles 3 0 R >>")],
    ["a PDF with an escaped name", pdf("<< /S /J#61vaScript /JS (app.alert(1)) >>")],
    ["a PDF with JavaScript in an object stream", objStm("<< /S /JavaScript /JS (app.alert(1)) >>")],
    ["a PDF with an object stream that cannot be unpacked", pdf("4 0 obj << /Type /ObjStm /Filter /FlateDecode >>\nstream\nnot zlib\nendstream endobj")],
  ])("refuses %s", (_label, bytes) => expect(pdfProblem(bytes)).not.toBeNull());
  it("accepts a plain object stream", () => expect(pdfProblem(objStm("<< /Type /Page >>"))).toBeNull());
  it("ignores bytes that spell /JS by chance inside compressed picture or font data", () => {
    const data = "\x8f\x13/JS\xb8-\xcf/Launch\x00\x9c";
    expect(pdfProblem(pdf(`5 0 obj << /Length ${data.length} /Filter /FlateDecode >>\nstream\n${data}\nendstream endobj`))).toBeNull();
  });
  it("cannot be fooled by a false stream /Length that would hide a script after it", () => {
    // The declared length runs far past "endstream": the check stops at the marker anyway.
    const hidden = "5 0 obj << /Length 99999 >>\nstream\nxx\nendstream endobj 6 0 obj << /S /JavaScript /JS (x) >> endobj";
    expect(pdfProblem(pdf(hidden))).not.toBeNull();
  });
  it("does not mistake longer names for active content", () =>
    expect(pdfProblem(pdf("<< /JSON 1 /JavaScriptless 2 >>"))).toBeNull());
});

describe("report addresses", () => {
  it.each([
    ["Zero-Trust Architecture Design: Identity, Policy and Network", "zero-trust-architecture-design-identity-policy-and-network"],
    ["  Café Security: Review 2026! ", "cafe-security-review-2026"],
    ["../../etc/passwd", "etc-passwd"],
  ])("%s -> %s", (title, slug) => expect(slugFromTitle(title)).toBe(slug));
  it("cuts long titles at a whole word, within 80 characters", () => {
    const slug = slugFromTitle("word ".repeat(40));
    expect(slug.length).toBeLessThanOrEqual(80);
    expect(slug.endsWith("word")).toBe(true);
  });
});

describe("admin API protection (no database needed)", () => {
  let base = "";
  let close = () => {};
  beforeAll(async () => {
    const server = createApp().listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    close = () => server.close();
  });
  afterAll(async () => {
    close();
    await closePools();
  });

  const post = (path: string, origin: string | null, body = "{}") =>
    fetch(`${base}/api/admin${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(origin ? { Origin: origin } : {}) },
      body,
    });

  it("refuses changes from another site, or with no origin", async () => {
    expect((await post("/login", "https://evil.example")).status).toBe(403);
    expect((await post("/login", null)).status).toBe(403);
  });

  it("checks sign-in input before touching the database", async () => {
    const response = await post("/login", "http://localhost:5173", JSON.stringify({ username: "" }));
    expect(response.status).toBe(400);
  });

  it("never caches admin answers and keeps security headers", async () => {
    const response = await post("/login", "https://evil.example");
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-frame-options")).toBe("DENY");
  });

  it("keeps the admin page out of search engines without naming it in robots.txt", async () => {
    expect((await post("/login", "https://evil.example")).headers.get("x-robots-tag")).toMatch(/noindex/);
    expect((await fetch(`${base}/admin`)).headers.get("x-robots-tag")).toMatch(/noindex/);
    expect(await (await fetch(`${base}/robots.txt`)).text()).not.toContain("admin");
  });
});
