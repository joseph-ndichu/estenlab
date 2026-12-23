// ---------------------------------------------------------------------------
// news/newsMix.ts - v1's "a fresh mix on every visit" (js/news-feeds.js).
//
// The site does not just show the newest headlines. Each visit picks a
// varied set:
//   * the previous visit's stories are skipped when there are enough others,
//     and stories seen recently rank lower
//   * at most two stories per publisher and one per CVE / topic, before
//     those rules relax to fill the set
//   * on Home, the world band alternates Cybersecurity and Technology
//   * stories with a picture always come first; among them, fresher rank higher
// Pure functions (no storage unless given), so test/newsMix.test.ts can
// check every rule.
// ---------------------------------------------------------------------------

import { newsRules } from "../../../shared/site";
import type { Story } from "../lib/types";

export type SeenEntry = { previous: string[]; order: string[] };
export type SeenHistory = Record<string, SeenEntry>;

const HISTORY_KEY = "tessen.news.seen.v5";
const HISTORY_LIMIT = 500;

// Check one story from the API or local storage; anything odd is dropped.
// (Defence in depth: the server already cleaned it.)
export function normaliseStory(item: unknown, now = Date.now()): Story | null {
  if (!item || typeof item !== "object") return null;
  const story = item as Record<string, unknown>;
  if (typeof story.id !== "string" || !/^[a-f0-9]{32}$/.test(story.id)) return null;
  if (typeof story.title !== "string" || story.title.length < 12) return null;
  if (typeof story.url !== "string" || !/^https:\/\/[^/\s]+\.[^/\s]+/.test(story.url)) return null;
  if (story.desk !== "cyber" && story.desk !== "tech") return null;
  const time = Date.parse(String(story.publishedAt));
  if (!Number.isFinite(time) || time > now + 5 * 60_000 || time < now - newsRules.recentDays * 86_400_000) return null;
  const image =
    typeof story.image === "string" && /^\/api\/news\/image\/[a-f0-9]{32}$/.test(story.image) ? story.image : null;
  return {
    id: story.id,
    title: story.title.slice(0, 250),
    url: story.url,
    source: String(story.source ?? "").slice(0, 60),
    desk: story.desk,
    region: story.region === "Kenya" ? "Kenya" : "global",
    publishedAt: new Date(time).toISOString(),
    image,
  };
}

// A clean, de-duplicated pool.
// Only stories with a real, verified photo are ever shown: one without a
// picture never enters the pool, on any page.
export function cleanPool(items: unknown, now = Date.now()): Story[] {
  const unique = new Map<string, Story>();
  for (const item of Array.isArray(items) ? items : []) {
    const story = normaliseStory(item, now);
    if (story?.image) unique.set(story.url, story);
  }
  return [...unique.values()];
}

// "CVE-2026-1234" (or the PHP2Shell flaw) in two headlines = the same event.
export function topicOf(story: Pick<Story, "title">): string | null {
  const title = story.title.toLowerCase();
  return title.match(/\bcve-\d{4}-\d+\b/)?.[0] ?? (title.includes("php2shell") ? "php2shell" : null);
}

function cryptoRandom(): number {
  return crypto.getRandomValues(new Uint32Array(1))[0] / 4_294_967_296;
}

// Fisher-Yates shuffle.
export function shuffle<T>(values: T[], random: () => number = cryptoRandom): T[] {
  const result = values.slice();
  for (let index = result.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [result[index], result[other]] = [result[other], result[index]];
  }
  return result;
}

export function chooseStories(
  values: Story[],
  key: string,
  count: number,
  options: { history: SeenHistory; now?: number; random?: () => number },
): { chosen: Story[]; entry: SeenEntry } {
  const now = options.now ?? Date.now();
  const old = options.history[key] ?? { previous: [], order: [] };
  const previous = new Set(Array.isArray(old.previous) ? old.previous : []);
  const order = Array.isArray(old.order) ? old.order : [];
  const seen = new Set(order);

  const eligible = values.filter((story) => !previous.has(story.id));
  const candidates = shuffle(eligible.length >= Math.min(count, values.length) ? eligible : values, options.random);

  // Lower is better: fresh and unseen.
  const rank = (story: Story) => {
    const days = Math.max(0, (now - Date.parse(story.publishedAt)) / 86_400_000);
    const freshness = days < 1 ? 0 : days < 3 ? 0.12 : days < 7 ? 0.35 : days < 14 ? 0.65 : 1;
    return freshness + (seen.has(story.id) ? 1.8 : 0);
  };
  candidates.sort((a, b) => rank(a) - rank(b));

  const chosen: Story[] = [];
  const perPublisher = new Map<string, number>();
  const topics = new Set<string>();
  // Stories with a picture always come first; one without a picture is used
  // only when there are not enough pictured stories to fill the band.
  const pools = [candidates.filter((story) => story.image), candidates];
  for (const pool of pools) {
    while (chosen.length < count) {
      const desired = chosen.length % 2 === 0 ? "cyber" : "tech";
      let next: Story | undefined;
      // Round 0: every rule. Round 1: any desk. Round 2: anything left.
      for (let round = 0; round < 3 && !next; round++) {
        next = pool.find((story) => {
          if (chosen.includes(story)) return false;
          const topic = topicOf(story);
          if (round < 2 && ((perPublisher.get(story.source) ?? 0) >= 2 || (topic && topics.has(topic)))) return false;
          if (round === 0 && key === "home-global" && story.desk !== desired) return false;
          return true;
        });
      }
      if (!next) break;
      chosen.push(next);
      perPublisher.set(next.source, (perPublisher.get(next.source) ?? 0) + 1);
      const topic = topicOf(next);
      if (topic) topics.add(topic);
    }
  }

  const ids = chosen.map((story) => story.id);
  return {
    chosen,
    entry: { previous: ids, order: [...order.filter((id) => !ids.includes(id)), ...ids].slice(-HISTORY_LIMIT) },
  };
}

// ---- Browser storage (optional: everything works without it) -------------

export function readHistory(): SeenHistory {
  try {
    const value = JSON.parse(localStorage.getItem(HISTORY_KEY) ?? "null");
    return value && typeof value === "object" && !Array.isArray(value) ? (value as SeenHistory) : {};
  } catch {
    return {};
  }
}

export function writeHistory(history: SeenHistory): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
  } catch {
    /* Optional storage. */
  }
}

// Pick a set for one band of a page and remember it for the next visit.
// A band's set for this visit. A full set stays frozen. A short one (chosen
// before enough headlines had arrived) is topped up: the stories already
// shown stay first, and `pick` fills the gaps from the others.
export function topUp(
  existing: Story[],
  values: Story[],
  count: number,
  pick: (others: Story[], wanted: number, kept: Story[]) => Story[],
): Story[] {
  if (!values.length || existing.length >= Math.min(count, values.length)) return existing;
  const ids = new Set(values.map((story) => story.id));
  const kept = existing.filter((story) => ids.has(story.id));
  const keptIds = new Set(kept.map((story) => story.id));
  return [...kept, ...pick(values.filter((story) => !keptIds.has(story.id)), count - kept.length, kept)];
}

// `already`: stories this visit has shown in the band (when topping it up),
// so they are remembered too.
export function pickForVisit(values: Story[], key: string, count: number, already: Story[] = []): Story[] {
  const history = readHistory();
  const { chosen, entry } = chooseStories(values, key, count, { history });
  const shownIds = [...already, ...chosen].map((story) => story.id);
  history[key] = already.length
    ? { previous: shownIds, order: [...entry.order.filter((id) => !shownIds.includes(id)), ...shownIds].slice(-HISTORY_LIMIT) }
    : entry;
  writeHistory(history);
  return chosen;
}
