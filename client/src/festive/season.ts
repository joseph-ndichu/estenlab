// ---------------------------------------------------------------------------
// festive/season.ts - when the Christmas shower plays.
//
//   * only during the season (SEASON below), by the visitor's own calendar
//   * at most once a day per browser: the first page opened that day
// "Already shown today" is remembered in this browser only (localStorage);
// nothing is sent anywhere. Without storage (private mode) it shows once per
// page load at most - never an error.
// ---------------------------------------------------------------------------

// 1 December to 6 January, every year. To change the season, edit these.
export const SEASON = { start: { month: 12, day: 1 }, end: { month: 1, day: 6 } };

const KEY = "estenlab.festive.lastShown";

// Inside the season? The season crosses New Year, so it is "after the start
// OR before the end".
export function inSeason(date: Date, season = SEASON): boolean {
  const value = (date.getMonth() + 1) * 100 + date.getDate();
  const start = season.start.month * 100 + season.start.day;
  const end = season.end.month * 100 + season.end.day;
  return start <= end ? value >= start && value <= end : value >= start || value <= end;
}

// "2026-11-12" in the visitor's own time zone.
export function dayKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// Should the shower play now? Pure, so it can be tested.
export function shouldShow(now: Date, lastShown: string | null, season = SEASON): boolean {
  return inSeason(now, season) && lastShown !== dayKey(now);
}

// Decide for this page view, and remember the day if it plays.
export function claimToday(now = new Date()): boolean {
  let last: string | null = null;
  try {
    last = localStorage.getItem(KEY);
  } catch {
    /* No storage: decide on the date alone. */
  }
  if (!shouldShow(now, last)) return false;
  try {
    localStorage.setItem(KEY, dayKey(now));
  } catch {
    /* Optional storage. */
  }
  return true;
}
