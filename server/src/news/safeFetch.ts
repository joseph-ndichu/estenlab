// ---------------------------------------------------------------------------
// news/safeFetch.ts - the only way the server downloads anything from outside.
//
// Every download must pass all of these, or it is refused:
//   1. https only; no username/password; no unusual port
//   2. the host must be on the publisher's allowlist (sources.ts)
//   3. DNS is checked at connect time: a private, loopback or link-local
//      address is refused (stops DNS-rebinding tricks)
//   4. redirects: at most 3, and each new address is checked again (1-3)
//   5. a total time limit and a size limit, so one slow or huge reply
//      cannot hurt us. Replies may come compressed (gzip, deflate, brotli):
//      the size limit counts the UNPACKED bytes, so a small "zip bomb" that
//      unpacks into gigabytes is cut off at the limit.
// ---------------------------------------------------------------------------

import { lookup as dnsLookup, type LookupAddress } from "node:dns";
import https from "node:https";
import type { LookupFunction } from "node:net";
import { isIP } from "node:net";
import type { Readable } from "node:stream";
import zlib from "node:zlib";

const MAX_REDIRECTS = 3;
const USER_AGENT = "EstenLabNews/2.0";

// Return the cleaned https address if it is allowed, otherwise null.
export function allowedUrl(value: unknown, allowedHosts: string[], base?: string): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const url = new URL(value.trim(), base);
    if (url.protocol !== "https:" || url.username || url.password || (url.port && url.port !== "443")) return null;
    url.port = "";
    const host = url.hostname.toLowerCase();
    if (!allowedHosts.includes(host)) return null;
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}

// ---- Private address check --------------------------------------------------

function ipv4ToNumber(address: string): number {
  return address.split(".").reduce((total, part) => total * 256 + Number(part), 0);
}

// Ranges that must never be contacted: "this network", private, carrier NAT,
// loopback, link-local (cloud metadata lives here), test nets, multicast.
const BLOCKED_V4: Array<[string, number]> = [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15],
  ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
];

// The 16 bytes of an IPv6 address (any spelling, including a trailing IPv4
// part), or null if it cannot be read.
function ipv6Bytes(address: string): number[] | null {
  let text = address.toLowerCase().replace(/%.*$/, ""); // drop a zone id (fe80::1%eth0)
  const tail = /(\d+\.\d+\.\d+\.\d+)$/.exec(text);
  if (tail) {
    const [a, b, c, d] = tail[1].split(".").map(Number);
    text = `${text.slice(0, tail.index)}${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`;
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const parts = (half: string) => (half ? half.split(":") : []);
  const head = parts(halves[0]);
  const rest = halves.length === 2 ? parts(halves[1]) : [];
  const missing = 8 - head.length - rest.length;
  if (halves.length === 2 ? missing < 1 : missing !== 0) return null;
  const groups = [...head, ...Array<string>(missing).fill("0"), ...rest];
  if (groups.some((group) => !/^[0-9a-f]{1,4}$/.test(group))) return null;
  return groups.flatMap((group) => {
    const value = parseInt(group, 16);
    return [value >> 8, value & 0xff];
  });
}

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) {
    const value = ipv4ToNumber(address);
    return !BLOCKED_V4.some(([base, bits]) => {
      const mask = (~0 << (32 - bits)) >>> 0;
      return ((value & mask) >>> 0) === ((ipv4ToNumber(base) & mask) >>> 0);
    });
  }
  if (family === 6) {
    const bytes = ipv6Bytes(address);
    if (!bytes) return false;
    const v4 = (at: number) => bytes.slice(at, at + 4).join(".");
    const zeroUpTo = (n: number) => bytes.slice(0, n).every((b) => b === 0);
    // ::ffff:a.b.c.d (mapped) and ::a.b.c.d (old "compatible" form, which
    // also covers :: and ::1) carry an IPv4 address: judge that address.
    if (zeroUpTo(10) && ((bytes[10] === 0xff && bytes[11] === 0xff) || (bytes[10] === 0 && bytes[11] === 0))) {
      return isPublicAddress(v4(12));
    }
    if (zeroUpTo(10)) return false; // anything else this close to :: is unusual
    const first = (bytes[0] << 8) | bytes[1];
    const second = (bytes[2] << 8) | bytes[3];
    if (first === 0x2002) return isPublicAddress(v4(2)); // 6to4 wraps an IPv4 address
    return !(
      (bytes[0] & 0xfe) === 0xfc || // unique local fc00::/7
      (bytes[0] === 0xfe && (bytes[1] & 0x80) === 0x80) || // link local fe80::/10, old site local fec0::/10
      bytes[0] === 0xff || // multicast
      (first === 0x2001 && second === 0x0db8) || // documentation
      (first === 0x2001 && second === 0x0000) || // Teredo tunnels wrap an IPv4 address
      (first === 0x0064 && second === 0xff9b) // NAT64 can reach private IPv4
    );
  }
  return false;
}

// Resolve the host name, and refuse to connect if ANY answer is not public.
export const publicOnlyLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "", 0);
    const list = (Array.isArray(addresses) ? addresses : []) as LookupAddress[];
    if (!list.length || list.some((entry) => !isPublicAddress(entry.address))) {
      return callback(new Error(`refused a non-public address for ${hostname}`), "", 0);
    }
    if ((options as { all?: boolean }).all) return (callback as (e: null, a: LookupAddress[]) => void)(null, list);
    callback(null, list[0].address, list[0].family);
  });
};

// ---- The download -----------------------------------------------------------

// Read a reply body, unpacking gzip, deflate or brotli, and stop as soon as
// the UNPACKED size passes maxBytes (a "zip bomb" never fills our memory).
export function readBody(source: Readable, encoding: string, maxBytes: number): Promise<Buffer> {
  const kind = encoding.trim().toLowerCase();
  const unpack: Readable | null =
    kind === "gzip" || kind === "x-gzip"
      ? source.pipe(zlib.createGunzip())
      : kind === "deflate"
        ? source.pipe(zlib.createInflate())
        : kind === "br"
          ? source.pipe(zlib.createBrotliDecompress())
          : kind === "identity" || kind === ""
            ? source
            : null;
  if (!unpack) return Promise.reject(new Error(`unsupported encoding ${kind.slice(0, 20)}`));
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    unpack.on("data", (chunk: Buffer) => {
      total += chunk.length;
      if (total > maxBytes) {
        unpack.destroy();
        return reject(new Error("response too large"));
      }
      chunks.push(chunk);
    });
    unpack.on("end", () => resolve(Buffer.concat(chunks)));
    unpack.on("error", reject);
    source.on("error", reject);
  });
}

export type FetchResult = { body: Buffer; contentType: string; url: string };

export type FetchOptions = { timeoutMs: number; maxBytes: number; accept: string };

function getOnce(url: string, options: FetchOptions, deadline: number): Promise<{ status: number; location?: string } & Partial<FetchResult>> {
  return new Promise((resolve, reject) => {
    const remaining = deadline - Date.now();
    if (remaining <= 0) return reject(new Error("timed out"));

    const request = https.get(
      url,
      {
        lookup: publicOnlyLookup,
        headers: { "user-agent": USER_AGENT, accept: options.accept, "accept-encoding": "gzip, deflate, br" },
      },
      (response) => {
        const status = response.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          response.resume();
          return resolve({ status, location: String(response.headers.location ?? "") });
        }
        if (status !== 200) {
          response.resume();
          return reject(new Error(`HTTP ${status}`));
        }
        if (Number(response.headers["content-length"] ?? 0) > options.maxBytes) {
          response.destroy();
          return reject(new Error("response too large"));
        }
        const encoding = String(response.headers["content-encoding"] ?? "");
        readBody(response, encoding, options.maxBytes).then(
          (body) => resolve({ status, body, contentType: String(response.headers["content-type"] ?? ""), url }),
          (error: unknown) => {
            response.destroy();
            reject(error instanceof Error ? error : new Error(String(error)));
          },
        );
      },
    );
    // One timer for the whole request: a server that trickles bytes slowly
    // is cut off too.
    const timer = setTimeout(() => request.destroy(new Error("timed out")), remaining);
    request.on("close", () => clearTimeout(timer));
    request.on("error", reject);
  });
}

// Download `value` if it is allowed, following safe redirects only.
export async function safeFetch(value: string, allowedHosts: string[], options: FetchOptions): Promise<FetchResult> {
  let url = allowedUrl(value, allowedHosts);
  if (!url) throw new Error("address is not on the allowlist");
  const deadline = Date.now() + options.timeoutMs;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const result = await getOnce(url, options, deadline);
    if (result.status === 200) return result as FetchResult;
    const next = allowedUrl(result.location, allowedHosts, url);
    if (!next) throw new Error("redirect to an address that is not allowed");
    url = next;
  }
  throw new Error("too many redirects");
}
