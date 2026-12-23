// The Games section: fair rounds, correct content, honest scoring.

import { describe, expect, it } from "vitest";
import { caesar, cipherScore } from "../src/games/CipherWheel";
import { cipherPhrases } from "../src/games/cipherData";
import { passwordPairs } from "../src/games/passwordData";
import { dealPairs } from "../src/games/PasswordDuel";
import { recordPlay, seededRandom } from "../src/games/progress";
import { scamMessages } from "../src/games/scamData";
import { dealRound } from "../src/games/SpotTheScam";

describe("game content", () => {
  it("has unique ids and an explanation for every answer", () => {
    expect(new Set(scamMessages.map((message) => message.id)).size).toBe(scamMessages.length);
    expect(new Set(passwordPairs.map((pair) => pair.id)).size).toBe(passwordPairs.length);
    for (const message of scamMessages) expect(message.clues.length).toBeGreaterThan(0);
    for (const pair of passwordPairs) expect(pair.why.length).toBeGreaterThan(20);
  });
  it("uses only web addresses that cannot lead anywhere", () => {
    for (const message of scamMessages) {
      for (const link of message.text.match(/https?:\/\/[^\s/]+/g) ?? []) expect(link).toMatch(/\.example$/);
    }
  });
  it("keeps cipher messages to capital letters and spaces", () => {
    for (const phrase of cipherPhrases) expect(phrase.text).toMatch(/^[A-Z ]+$/);
  });
});

describe("rounds", () => {
  it("deals four scams and two genuine messages, the same for one day's seed", () => {
    const round = dealRound(seededRandom("scam-2026-11-03"));
    expect(round).toHaveLength(6);
    expect(round.filter((message) => message.scam)).toHaveLength(4);
    expect(new Set(round).size).toBe(6);
    expect(dealRound(seededRandom("scam-2026-11-03"))).toEqual(round);
    expect(dealRound(seededRandom("scam-2026-11-04"))).not.toEqual(round);
  });
  it("deals six different password pairs", () => {
    const pairs = dealPairs(seededRandom("password-2026-11-03"));
    expect(new Set(pairs.map((shown) => shown.pair.id)).size).toBe(6);
  });
});

describe("cipher", () => {
  it("shifts letters and back again, leaving spaces alone", () => {
    expect(caesar("ABC XYZ", 3)).toBe("DEF ABC");
    expect(caesar(caesar("LOCK YOUR SCREEN", 17), -17)).toBe("LOCK YOUR SCREEN");
  });
  it("scores the shortest route highest", () => {
    expect(cipherScore(3, 3)).toBe(10);
    expect(cipherScore(3, 23)).toBe(10); // three turns back
    expect(cipherScore(23, 23)).toBeLessThan(10);
    expect(cipherScore(500, 5)).toBe(1);
  });
});

describe("streak", () => {
  const start = { best: 0, plays: 0, streak: 0, lastDay: "" };
  it("counts days in a row, once per day, and restarts after a gap", () => {
    const one = recordPlay(start, 4, "2026-11-03");
    expect(one).toEqual({ best: 4, plays: 1, streak: 1, lastDay: "2026-11-03" });
    const sameDay = recordPlay(one, 6, "2026-11-03");
    expect(sameDay).toMatchObject({ best: 6, plays: 2, streak: 1 });
    expect(recordPlay(sameDay, 2, "2026-11-04")).toMatchObject({ best: 6, streak: 2 });
    expect(recordPlay(sameDay, 2, "2026-11-06")).toMatchObject({ streak: 1 });
    expect(recordPlay({ ...one, lastDay: "2026-10-31" }, 1, "2026-11-01").streak).toBe(2); // across a month end
  });
});
