// ---------------------------------------------------------------------------
// games/progress.ts - scores and the daily streak, kept in this browser only.
//
// No account and nothing sent anywhere. Everything works without storage
// (private mode): scores then simply are not remembered.
// ---------------------------------------------------------------------------

export type GameId = "scam" | "password" | "cipher";

export type GameRecord = { best: number; plays: number; streak: number; lastDay: string };
export type Progress = Record<GameId, GameRecord>;

const KEY = "tessen.games.v1";

// "2026-11-03" in the visitor's own time zone (a day is their day).
export function dayKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function clean(value: unknown): GameRecord {
  const record = (value && typeof value === "object" ? value : {}) as Partial<GameRecord>;
  const number = (n: unknown) => (typeof n === "number" && Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0);
  return {
    best: number(record.best),
    plays: number(record.plays),
    streak: number(record.streak),
    lastDay: typeof record.lastDay === "string" && /^\d{4}-\d{2}-\d{2}$/.test(record.lastDay) ? record.lastDay : "",
  };
}

export function readProgress(): Progress {
  let saved: Partial<Record<GameId, unknown>> = {};
  try {
    const value = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (value && typeof value === "object") saved = value as typeof saved;
  } catch {
    /* Optional storage. */
  }
  return { scam: clean(saved.scam), password: clean(saved.password), cipher: clean(saved.cipher) };
}

// A finished game: keep the best score, and count the streak of days played
// in a row (a second game on the same day does not add to it).
export function recordPlay(previous: GameRecord, score: number, today = dayKey()): GameRecord {
  const yesterday = new Date(`${today}T12:00:00`);
  yesterday.setDate(yesterday.getDate() - 1);
  const streak =
    previous.lastDay === today ? Math.max(1, previous.streak) : previous.lastDay === dayKey(yesterday) ? previous.streak + 1 : 1;
  return { best: Math.max(previous.best, score), plays: previous.plays + 1, streak, lastDay: today };
}

export function saveProgress(progress: Progress): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    /* Optional storage. */
  }
}

// ---- The player's level -------------------------------------------------------
// Experience (XP) comes from what is already saved: 10 XP per point of each
// game's best score, plus 5 XP for every finished game. Every 100 XP is a
// level; the rank is a fun name for it.

export const XP_PER_LEVEL = 100;

const RANKS: Array<[number, string]> = [
  [1, "Rookie"],
  [2, "Apprentice"],
  [3, "Defender"],
  [5, "Guardian"],
  [8, "Cyber Knight"],
  [12, "Legend"],
];

export type PlayerStats = { xp: number; level: number; intoLevel: number; rank: string; streak: number; plays: number };

export function playerStats(progress: Progress, today = dayKey()): PlayerStats {
  const records = Object.values(progress);
  const xp = records.reduce((total, record) => total + record.best * 10 + record.plays * 5, 0);
  const level = 1 + Math.floor(xp / XP_PER_LEVEL);
  const rank = RANKS.filter(([from]) => level >= from).at(-1)?.[1] ?? "Rookie";
  // A streak counts only while it is alive: played today or yesterday.
  const yesterday = new Date(`${today}T12:00:00`);
  yesterday.setDate(yesterday.getDate() - 1);
  const alive = (record: GameRecord) => record.lastDay === today || record.lastDay === dayKey(yesterday);
  const streak = Math.max(0, ...records.filter(alive).map((record) => record.streak));
  return { xp, level, intoLevel: xp % XP_PER_LEVEL, rank, streak, plays: records.reduce((total, record) => total + record.plays, 0) };
}

// ---- A repeatable shuffle: the same day gives every visitor the same game ----

export function seededRandom(seed: string): () => number {
  let state = 2166136261;
  for (const character of seed) state = Math.imul(state ^ character.charCodeAt(0), 16777619);
  return () => {
    state = Math.imul(state ^ (state >>> 15), 2246822507);
    state = Math.imul(state ^ (state >>> 13), 3266489909);
    state ^= state >>> 16;
    return (state >>> 0) / 4_294_967_296;
  };
}

export function pick<T>(values: T[], count: number, random: () => number): T[] {
  const pool = values.slice();
  for (let index = pool.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [pool[index], pool[other]] = [pool[other], pool[index]];
  }
  return pool.slice(0, count);
}
