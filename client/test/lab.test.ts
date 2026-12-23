// The Security Lab: honest password estimates, a private leak check and a
// fair habits score.

import { describe, expect, it } from "vitest";
import { describeAgent, describeTimeZone } from "../src/lab/readout";
import { habits, scoreHabits } from "../src/lab/habitPlan";
import { countInRange, describeDuration, estimatePassword, sha1Hex } from "../src/lab/password";

describe("password estimate", () => {
  it("ranks obvious passwords as very weak", () => {
    for (const weak of ["123456", "password", "P@ssw0rd", "qwerty123", "Nairobi2024", "iloveyou", "aaaaaaaa"]) {
      expect(estimatePassword(weak).level, weak).toBe(0);
    }
  });
  it("ranks long, unpredictable passwords as strong", () => {
    expect(estimatePassword("vR7#qLz!m2Xw9@Tk").level).toBe(4);
    expect(estimatePassword("xkqzvbnwtyplmrhd").level).toBeGreaterThanOrEqual(3);
  });
  it("is not fooled by symbol swaps or added years", () => {
    const plain = estimatePassword("password").log10Guesses;
    expect(estimatePassword("p@$$w0rd").log10Guesses).toBeLessThan(plain + 2);
    expect(estimatePassword("Arsenal2019!").level).toBeLessThanOrEqual(1);
  });
  it("says why", () => {
    expect(estimatePassword("Mombasa1990").findings.join(" ")).toMatch(/mombasa/);
    expect(estimatePassword("Mombasa1990").findings.join(" ")).toMatch(/year/);
  });
  it("describes durations in everyday words", () => {
    expect(describeDuration(0.2)).toBe("less than a second");
    expect(describeDuration(90)).toBe("1.5 minutes");
    expect(describeDuration(31_557_600 * 5000)).toBe("5 thousand years");
    expect(describeDuration(1e30)).toBe("longer than the universe has existed");
  });
});

describe("leak check", () => {
  it("hashes like the leak database does", async () => {
    expect(await sha1Hex("password")).toBe("5BAA61E4C9B93F3F0682250B6CF8331B7EE68FD8");
  });
  it("finds only an exact hash ending", () => {
    const range = "1D2DA4053E34E76F6576ED1DA63134B5E2A:2\n1E4C9B93F3F0682250B6CF8331B7EE68FD8:3861493\n1E4C9B93F3F0682250B6CF8331B7EE68FD9:7";
    expect(countInRange(range, "1E4C9B93F3F0682250B6CF8331B7EE68FD8")).toBe(3861493);
    expect(countInRange(range, "0000000000000000000000000000000000A")).toBe(0);
  });
});

describe("habits check-up", () => {
  const all = (value: number) => Object.fromEntries(habits.map((habit) => [habit.id, value]));
  it("scores from 0 to 100", () => {
    expect(scoreHabits(all(0)).score).toBe(0);
    expect(scoreHabits(all(2)).score).toBe(100);
    expect(scoreHabits(all(2)).plan).toHaveLength(0);
  });
  it("puts the most valuable fix first", () => {
    const plan = scoreHabits(all(0)).plan;
    expect(plan).toHaveLength(habits.length);
    expect(plan[0].weight).toBe(3);
    expect(plan.at(-1)?.weight).toBe(1);
  });
  it("has unique ids and real advice", () => {
    expect(new Set(habits.map((habit) => habit.id)).size).toBe(habits.length);
    for (const habit of habits) expect(habit.steps.length).toBeGreaterThanOrEqual(3);
  });
});

describe("device read-out", () => {
  it("names common browsers and systems", () => {
    expect(describeAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/142.0.0.0 Safari/537.36")).toEqual({
      browser: "Chrome 142",
      os: "Windows 10 or 11",
    });
    expect(describeAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1")).toEqual({
      browser: "Safari 18",
      os: "iOS 18.1",
    });
    expect(describeAgent("Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0").browser).toBe("Firefox 140");
  });
  it("turns a time zone into words", () => {
    expect(describeTimeZone("Africa/Nairobi", 180)).toBe("Nairobi time (UTC+3)");
    expect(describeTimeZone("Asia/Kolkata", 330)).toBe("Kolkata time (UTC+5:30)");
    expect(describeTimeZone("America/New_York", -300)).toBe("New York time (UTC-5)");
  });
});
