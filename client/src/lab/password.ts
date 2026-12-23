// ---------------------------------------------------------------------------
// lab/password.ts - how long a password would survive, and whether it has
// already leaked.
//
// The password never leaves the browser:
//   * estimatePassword() is plain arithmetic done on this device.
//   * leakCount() hashes the password here (SHA-1), then asks our server for
//     every leaked hash that starts with the same FIVE characters. Hundreds
//     of unrelated passwords share each prefix, so neither our server nor
//     the leak database can tell which one was asked about. The comparison
//     with the full hash happens here.
// ---------------------------------------------------------------------------

// Words and patterns that cracking tools try first. Not a full dictionary:
// enough to catch what people actually choose.
const WORDS = [
  "password", "passw", "qwertyuiop", "qwerty", "asdfghjkl", "asdfgh", "asdf", "zxcvbnm", "zxcvbn", "qazwsx", "1q2w3e4r", "1q2w3e",
  "admin", "administrator", "welcome", "letmein", "login", "master", "secret", "access", "trustno", "changeme", "default", "guest",
  "iloveyou", "love", "lovely", "princess", "sunshine", "angel", "baby", "honey", "sweet", "flower", "beautiful", "forever",
  "dragon", "monkey", "tiger", "shadow", "killer", "ninja", "batman", "superman", "pokemon", "starwars", "matrix", "hunter",
  "football", "soccer", "baseball", "basketball", "arsenal", "chelsea", "liverpool", "manchester", "united", "barcelona", "madrid", "gunners",
  "kenya", "nairobi", "mombasa", "kisumu", "nakuru", "eldoret", "safaricom", "mpesa", "airtel", "harambee", "jambo", "simba", "africa",
  "jesus", "christ", "blessed", "blessing", "grace", "faith", "amen", "god", "lord", "heaven", "allah", "mungu",
  "january", "february", "march", "april", "june", "july", "august", "september", "october", "november", "december",
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday", "summer", "winter", "spring", "autumn",
  "john", "james", "david", "michael", "daniel", "joseph", "peter", "paul", "mary", "grace", "faith", "mercy", "brian", "kevin", "dennis",
  "mwangi", "kamau", "otieno", "wanjiru", "njeri", "achieng", "kiprop", "mutua", "omondi", "wambui",
  "google", "facebook", "instagram", "whatsapp", "tiktok", "twitter", "youtube", "gmail", "yahoo", "microsoft", "apple", "samsung", "android", "iphone",
  "computer", "internet", "money", "freedom", "family", "mother", "father", "school", "office", "hello", "test", "user", "pass", "abc",
].sort((first, second) => second.length - first.length); // longest match first

// Passwords so common that they are the first hundred guesses of any attack.
const TOP = new Set([
  "123456", "123456789", "12345678", "12345", "1234567", "1234567890", "111111", "000000", "123123", "password", "password1",
  "qwerty", "qwerty123", "abc123", "iloveyou", "admin", "welcome", "letmein", "654321", "666666", "1q2w3e4r", "passw0rd", "p@ssw0rd",
]);

// Letters people swap for look-alike symbols. Cracking tools undo these.
const LEET: Record<string, string> = { "4": "a", "@": "a", "3": "e", "1": "i", "!": "i", "0": "o", $: "s", "5": "s", "7": "t" };

export type Estimate = {
  log10Guesses: number;
  seconds: number; // at GUESSES_PER_SECOND, on average
  level: 0 | 1 | 2 | 3 | 4;
  label: string;
  findings: string[];
};

// One modern graphics card testing a leaked list of quickly-hashed passwords.
// Real attackers rent many; well-protected sites slow this down a lot. It is
// a fair "assume the worst" figure, not a promise.
export const GUESSES_PER_SECOND = 1e10;

const LABELS = ["Very weak", "Weak", "Fair", "Strong", "Excellent"] as const;

function charChoices(char: string): number {
  if (/[a-z]/.test(char)) return 26;
  if (/[A-Z]/.test(char)) return 26;
  if (/[0-9]/.test(char)) return 10;
  if (char.charCodeAt(0) < 128) return 33; // keyboard symbols and space
  return 100; // other alphabets and emoji
}

// The length of a run like "1234", "dcba" (step = +1 / -1) or "aaaa" (0).
function runLength(text: string, start: number, step: number): number {
  let length = 1;
  while (start + length < text.length && text.charCodeAt(start + length) - text.charCodeAt(start + length - 1) === step) length++;
  return length;
}

export function estimatePassword(password: string): Estimate {
  const lower = password.toLowerCase();
  const plain = [...lower].map((char) => LEET[char] ?? char).join("");
  const findings: string[] = [];
  const note = (text: string) => void (findings.includes(text) || findings.push(text));
  let log = 0;
  let index = 0;

  while (index < password.length) {
    // 1. A common word, as typed or with symbols swapped back to letters.
    const direct = WORDS.find((word) => lower.startsWith(word, index));
    const swapped = WORDS.find((word) => plain.startsWith(word, index));
    const word = swapped && (!direct || swapped.length > direct.length) ? swapped : direct;
    if (word && word.length >= 3) {
      const typed = password.slice(index, index + word.length);
      const disguised = word !== direct;
      log += 3 + (/[A-Z]/.test(typed.slice(1)) ? 1 : /[A-Z]/.test(typed) ? 0.3 : 0) + (disguised ? 0.5 : 0);
      note(
        disguised
          ? `Contains “${word}” with letters swapped for symbols. Cracking tools undo swaps like @ for a and 0 for o automatically.`
          : `Contains the common word “${word}”. Cracking tools try words and names before anything else.`,
      );
      index += word.length;
      continue;
    }
    // 2. A year.
    if (/^(19[4-9]\d|20[0-3]\d)/.test(password.slice(index))) {
      log += 2;
      note("Contains a year. Birth years and the current year are among the first things tried.");
      index += 4;
      continue;
    }
    // 3. A run (1234, cba) or a repeat (aaa).
    const run = Math.max(runLength(lower, index, 1), runLength(lower, index, -1));
    const repeat = runLength(lower, index, 0);
    if (run >= 3 || repeat >= 3) {
      const length = Math.max(run, repeat);
      log += 1.2 + Math.log10(length);
      note(
        repeat >= run
          ? "Contains a repeated character. Repeats add almost nothing."
          : `Contains the run “${password.slice(index, index + length)}”. Sequences add almost nothing.`,
      );
      index += length;
      continue;
    }
    // 4. Anything else must be guessed one character at a time.
    log += Math.log10(charChoices(password[index]));
    index++;
  }

  if (TOP.has(lower)) {
    log = Math.min(log, 2);
    findings.unshift("This is one of the most used passwords in the world. It is tried in the first second of any attack.");
  }
  if (password.length > 0 && password.length < 10) note(`Only ${password.length} characters long. Each extra character multiplies the attacker's work.`);
  if (/^\d+$/.test(password)) note("Digits only: ten choices per position instead of ninety.");

  const seconds = 10 ** log / 2 / GUESSES_PER_SECOND; // on average, half the guesses are needed
  const level = seconds < 60 ? 0 : seconds < 86_400 ? 1 : seconds < 31_557_600 ? 2 : seconds < 31_557_600 * 1000 ? 3 : 4;
  if (!findings.length && level >= 3) findings.push("No common words, years or patterns found, and it is long. That is what makes a password hard to crack.");
  return { log10Guesses: log, seconds, level, label: LABELS[level], findings };
}

// "3 seconds", "4 months", "2 thousand years"...
export function describeDuration(seconds: number): string {
  const YEAR = 31_557_600;
  const unit = (value: number, name: string) => {
    const rounded = value >= 10 ? Math.round(value) : Math.round(value * 10) / 10;
    return `${rounded.toLocaleString("en")} ${name}${rounded === 1 ? "" : "s"}`;
  };
  if (seconds < 1) return "less than a second";
  if (seconds < 60) return unit(seconds, "second");
  if (seconds < 3600) return unit(seconds / 60, "minute");
  if (seconds < 86_400) return unit(seconds / 3600, "hour");
  if (seconds < YEAR / 12) return unit(seconds / 86_400, "day");
  if (seconds < YEAR) return unit(seconds / (YEAR / 12), "month");
  const years = seconds / YEAR;
  if (years < 1e3) return unit(years, "year");
  if (years < 1e6) return `${Math.round(years / 1e3).toLocaleString("en")} thousand years`;
  if (years < 1e9) return `${Math.round(years / 1e6).toLocaleString("en")} million years`;
  if (years < 1.38e10) return `${Math.round(years / 1e9).toLocaleString("en")} billion years`;
  return "longer than the universe has existed";
}

// ---- Has it leaked? -----------------------------------------------------------

export async function sha1Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
}

// How many times `suffix` appears in the server's list ("SUFFIX:COUNT" lines).
export function countInRange(rangeText: string, suffix: string): number {
  for (const line of rangeText.split("\n")) {
    const [ending, times] = line.trim().split(":");
    if (ending === suffix) return Number(times) || 0;
  }
  return 0;
}

export type LeakResult = { hash: string; prefix: string; candidates: number; timesSeen: number };

export async function leakCount(password: string, signal?: AbortSignal): Promise<LeakResult> {
  const hash = await sha1Hex(password);
  const prefix = hash.slice(0, 5);
  // The ONLY thing sent: five characters of the hash.
  const response = await fetch(`/api/lab/pwned?prefix=${prefix}`, { signal, credentials: "omit", headers: { Accept: "text/plain" } });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new Error(body?.error ?? "The leaked-password list could not be reached. Please try again in a moment.");
  }
  const text = await response.text();
  return { hash, prefix, candidates: text ? text.split("\n").length : 0, timesSeen: countInRange(text, hash.slice(5)) };
}
