// ---------------------------------------------------------------------------
// admin/passwords.ts - storing and checking admin passwords safely.
//
// A password is never stored. We store a scrypt hash: a slow, salted,
// memory-hard fingerprint, so even a stolen database cannot be turned back
// into passwords cheaply. Built into Node (node:crypto) - no extra package.
// Strength follows the OWASP Password Storage Cheat Sheet (see below).
//
// Stored format:  scrypt$<N>$<r>$<p>$<salt base64>$<hash base64>
// ---------------------------------------------------------------------------

import { randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from "node:crypto";

// OWASP Password Storage Cheat Sheet: scrypt with N=2^17, r=8, p=1. Each
// check uses about 128 MiB of memory for a moment (that is what makes
// guessing slow and expensive), so at most two checks run at once: a burst
// of sign-in attempts queues instead of exhausting the server's memory.
const N = 2 ** 17;
const R = 8;
const P = 1;
const KEY_LENGTH = 64;
const MAX_MEMORY = 256 * 1024 * 1024; // above 128 * N * r, with room to spare
const AT_ONCE = 2;

let running = 0;
const waiting: Array<() => void> = [];
async function oneAtATime<T>(work: () => Promise<T>): Promise<T> {
  if (running >= AT_ONCE) await new Promise<void>((resolve) => waiting.push(resolve));
  running += 1;
  try {
    return await work();
  } finally {
    running -= 1;
    waiting.shift()?.();
  }
}

function derive(password: string, salt: Buffer, options: ScryptOptions): Promise<Buffer> {
  return oneAtATime(
    () =>
      new Promise((resolve, reject) => {
        scrypt(password, salt, KEY_LENGTH, { ...options, maxmem: MAX_MEMORY }, (error, key) =>
          error ? reject(error) : resolve(key),
        );
      }),
  );
}

// Settings read back from a stored hash must be sane (a damaged or planted
// value must not make a check take forever or eat all memory).
const stored = (value: string | undefined, low: number, high: number) => {
  const number = Number(value);
  return Number.isInteger(number) && number >= low && number <= high ? number : null;
};

// The rule shown to whoever sets the password.
export const PASSWORD_RULE = "at least 12 characters";

export function passwordProblem(password: string): string | null {
  if (password.length < 12) return `The password must be ${PASSWORD_RULE}.`;
  if (password.length > 200) return "The password is too long (200 characters at most).";
  return null;
}

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, { N, r: R, p: P });
  return ["scrypt", N, R, P, salt.toString("base64"), key.toString("base64")].join("$");
}

export async function verifyPassword(password: string, storedHash: string): Promise<boolean> {
  const [scheme, n, r, p, salt, hash] = storedHash.split("$");
  // Older hashes (N=2^15) still verify; resetting the password with
  // `npm run admin:create` stores it at today's strength.
  const cost = { N: stored(n, 2 ** 14, 2 ** 17), r: stored(r, 8, 8), p: stored(p, 1, 4) };
  if (scheme !== "scrypt" || !salt || !hash || !cost.N || !cost.r || !cost.p) return false;
  if ((cost.N & (cost.N - 1)) !== 0) return false; // N must be a power of two
  const expected = Buffer.from(hash, "base64");
  const key = await derive(password, Buffer.from(salt, "base64"), { N: cost.N, r: cost.r, p: cost.p });
  // Constant-time comparison: the time taken reveals nothing about the hash.
  return key.length === expected.length && timingSafeEqual(key, expected);
}

// A hash of a password nobody has, checked when the username is unknown, so
// a wrong username takes as long as a wrong password (no account guessing).
let dummyHash: Promise<string> | null = null;
export function dummyPasswordHash(): Promise<string> {
  dummyHash ??= hashPassword(randomBytes(24).toString("base64url"));
  return dummyHash;
}
