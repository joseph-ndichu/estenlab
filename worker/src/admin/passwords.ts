// ---------------------------------------------------------------------------
// admin/passwords.ts - checking admin passwords within the free plan's
// 10 ms CPU budget per request.
//
// The VPS version used Node's scrypt, which the Workers runtime does not
// offer, and a scrypt-strength check would blow the CPU budget anyway.
// The check is therefore two-stage:
//
//   stage 1 (the admin's browser): PBKDF2-SHA-256 over the password with a
//     fixed pepper and 300,000 iterations. The browser sends only the
//     32-byte result, never the password.
//   stage 2 (this Worker): PBKDF2-SHA-256 over the stage-1 key with a
//     random per-user salt and 10,000 iterations. Cheap enough for the CPU
//     budget, while an offline attack on a stolen database still pays the
//     300,000-iteration stage per guess: the pepper is public by design,
//     the cost lives in the iteration count.
//
// Stored format:  pbkdf2$<iter>$<salt base64>$<hash base64>
// ---------------------------------------------------------------------------

import { adminPasswordKeys } from "../../../shared/site.js";

const encoder = new TextEncoder();

function unhex(hex: string): Uint8Array {
  const out = new Uint8Array(hex.length / 2);
  for (let index = 0; index < out.length; index++) out[index] = parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  return out;
}

function toBase64(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}

function fromBase64(value: string): Uint8Array {
  return Uint8Array.from(atob(value), (character) => character.charCodeAt(0));
}

async function pbkdf2(password: Uint8Array, salt: Uint8Array, iterations: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey("raw", password, "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    key,
    256,
  );
  return new Uint8Array(bits);
}

// A stage-1 key arrives as 64 hex characters (32 bytes).
export const CLIENT_KEY_HEX = /^[0-9a-f]{64}$/;

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  let diff = a.length ^ b.length;
  for (let index = 0; index < Math.max(a.length, b.length); index++) {
    diff |= (a[index] ?? 0) ^ (b[index] ?? 0);
  }
  return diff === 0;
}

// Settings read back from a stored hash must be sane (a damaged or planted
// value must not make a check take forever).
function storedIterations(value: string | undefined): number | null {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1_000 && number <= 200_000 ? number : null;
}

// Turn a stage-1 key into the stored hash (stage two).
export async function hashClientKey(clientKeyHex: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await pbkdf2(unhex(clientKeyHex), salt, adminPasswordKeys.serverIterations);
  return `pbkdf2$${adminPasswordKeys.serverIterations}$${toBase64(salt)}$${toBase64(key)}`;
}

export async function verifyClientKey(clientKeyHex: string, storedHash: string): Promise<boolean> {
  const [scheme, iterations, salt, hash] = storedHash.split("$");
  const count = storedIterations(iterations);
  if (scheme !== "pbkdf2" || !count || !salt || !hash) return false;
  const expected = fromBase64(hash);
  const key = await pbkdf2(unhex(clientKeyHex), fromBase64(salt), count);
  return key.length === expected.length && timingSafeEqual(key, expected);
}

// The same cost as a real check, for an unknown username, so a wrong
// username takes as long as a wrong password (nothing to learn).
export async function verifyDummy(clientKeyHex: string): Promise<boolean> {
  await pbkdf2(unhex(clientKeyHex), crypto.getRandomValues(new Uint8Array(16)), adminPasswordKeys.serverIterations);
  return false;
}

// The rule shown to whoever sets the password.
export const PASSWORD_RULE = "at least 12 characters";

export function passwordProblem(password: string): string | null {
  if (password.length < 12) return `The password must be ${PASSWORD_RULE}.`;
  if (password.length > 200) return "The password is too long (200 characters at most).";
  return null;
}
