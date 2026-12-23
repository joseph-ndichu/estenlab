// ---------------------------------------------------------------------------
// news/text.ts - turn untrusted publisher text into plain, safe text.
//
// Feed content is untrusted: it may contain HTML, scripts, odd characters or
// a 5,000-character "title". Everything shown to visitors passes `plain()`,
// and React renders it as text (never as HTML) on top of that.
// ---------------------------------------------------------------------------

const NAMED: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "-",
  rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…",
};

// Decode CDATA and the HTML entities publishers use. Unknown entities stay
// as they are; invalid character numbers are dropped.
export function decode(value: unknown): string {
  return String(value ?? "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (all, entity: string) => {
      if (entity[0] !== "#") return NAMED[entity.toLowerCase()] ?? all;
      const code = entity[1].toLowerCase() === "x" ? parseInt(entity.slice(2), 16) : parseInt(entity.slice(1), 10);
      const valid = code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff);
      return valid ? String.fromCodePoint(code) : "";
    });
}

// Plain text: decoded twice (feeds often double-encode), scripts and styles
// removed with their contents, tags removed, long dashes (U+2014) made plain
// hyphens, control characters removed, spaces tidied, and cut to `length`
// characters.
export function plain(value: unknown, length = 280): string {
  return decode(decode(value))
    .replace(/<script\b[\s\S]*?<\/script\s*>|<style\b[\s\S]*?<\/style\s*>/gi, "")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s*\u2014\s*/g, " - ")
    // eslint-disable-next-line no-control-regex -- deliberately strips control characters from publisher text
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, length);
}
