// The Christmas shower: the right season, and at most once a day.

import { describe, expect, it } from "vitest";
import { dayKey, inSeason, shouldShow } from "../src/festive/season";

const at = (text: string) => new Date(`${text}T10:00:00`);

describe("the Christmas season (1 Dec - 6 Jan)", () => {
  it.each(["2026-12-01", "2026-12-25", "2026-12-31", "2027-01-01", "2027-01-06"])("%s is in season", (day) =>
    expect(inSeason(at(day))).toBe(true),
  );
  it.each(["2026-11-30", "2026-11-14", "2027-01-07", "2027-06-15", "2026-10-31"])("%s is not", (day) => expect(inSeason(at(day))).toBe(false));
});

describe("once a day", () => {
  it("plays on the first page of the day, then not again until tomorrow", () => {
    const today = at("2026-12-20");
    expect(shouldShow(today, null)).toBe(true);
    expect(shouldShow(today, dayKey(today))).toBe(false);
    expect(shouldShow(at("2026-12-21"), dayKey(today))).toBe(true);
  });
  it("never plays out of season", () => expect(shouldShow(at("2027-03-01"), null)).toBe(false));
});
