// ---------------------------------------------------------------------------
// games/passwordData.ts - pairs for "Stronger Password". All are invented
// examples; none should ever be used as a real password (they are now public).
// `stronger` is 0 or 1: which of the two is harder to crack, and `why`.
// ---------------------------------------------------------------------------

export type PasswordPair = { id: string; options: [string, string]; stronger: 0 | 1; why: string };

export const passwordPairs: PasswordPair[] = [
  {
    id: "length",
    options: ["P@ssw0rd!", "purple-kettle-drives-slowly"],
    stronger: 1,
    why: "Length beats symbols. Four random words are far harder to guess than a common word with predictable swaps (@ for a, 0 for o).",
  },
  {
    id: "keyboard",
    options: ["qwerty123456", "Tuk9-moon-lamp"],
    stronger: 1,
    why: "Keyboard patterns and number runs are among the first things attackers try, however long they are.",
  },
  {
    id: "personal",
    options: ["Wanjiku1994", "bread#violin#orbit"],
    stronger: 1,
    why: "A name and a birth year can be found on social media. Unrelated words cannot be looked up.",
  },
  {
    id: "year",
    options: ["Nairobi2026!", "x7Kq2mVw"],
    stronger: 1,
    why: "A place plus the current year plus '!' is a pattern attackers test directly. Eight truly random characters are stronger, though still short.",
  },
  {
    id: "short-random",
    options: ["k9$Tz", "correct-horse-battery-staple-kenya"],
    stronger: 1,
    why: "Five characters can be tried exhaustively in moments, whatever they are. Length matters most.",
  },
  {
    id: "repeat",
    options: ["aaaaaaaaaaaaaaaa", "gH4-wind-Tr0ut"],
    stronger: 1,
    why: "Sixteen of the same letter is long but has no variety: it is on every attacker's list.",
  },
  {
    id: "leet",
    options: ["Tr0ub4dor&3", "mango river satellite jumps"],
    stronger: 1,
    why: "Swapping letters for look-alike symbols adds very little. A longer passphrase of random words adds a lot.",
  },
  {
    id: "team",
    options: ["GorMahia4Ever", "7 lazy drums under paint"],
    stronger: 1,
    why: "Favourite teams, bands and slogans appear in leaked password lists. An odd, made-up phrase does not.",
  },
  {
    id: "manager",
    options: ["vT8#qLz2!nWr5@Kd", "Summer2026Summer2026"],
    stronger: 0,
    why: "Sixteen random characters from a password manager beat a repeated season-and-year, which is a known pattern.",
  },
  {
    id: "reuse",
    options: ["Blue-Tractor-91-Facebook", "wR3!mPq8"],
    stronger: 0,
    why: "The longer one wins here, but notice the trap: if you only change the site name at the end, one leak reveals your pattern for every site.",
  },
  {
    id: "phrase",
    options: ["iloveyou2", "My cat hates Mondays, 4 real"],
    stronger: 1,
    why: "'iloveyou' is one of the most common passwords in the world. A personal sentence nobody else would say is long and memorable.",
  },
  {
    id: "default",
    options: ["admin1234", "admin1234 but I changed it to otter-fig-87-lake"],
    stronger: 1,
    why: "Default passwords on routers and cameras are published online. Changing them is the single most useful thing you can do.",
  },
];
