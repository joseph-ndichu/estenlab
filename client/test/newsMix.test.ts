// v1's news rotation rules (news-feeds.js choose()), checked one by one.

import { describe, expect, it } from "vitest";
import { chooseStories, cleanPool, normaliseStory, topicOf, topUp } from "../src/news/newsMix";
import type { Story } from "../src/lib/types";

const NOW = Date.parse("2026-11-03T12:00:00Z");
let counter = 0;

function story(partial: Partial<Story> = {}): Story {
  counter += 1;
  const id = counter.toString(16).padStart(32, "0");
  return {
    id,
    title: `Headline number ${counter} about security`,
    url: `https://news.example.com/${counter}`,
    source: `Publisher ${counter}`,
    desk: "cyber",
    region: "global",
    publishedAt: new Date(NOW - 3_600_000).toISOString(),
    image: `/api/news/image/${id}`,
    ...partial,
  };
}

const noShuffle = () => 0.999999; // repeatable order

describe("chooseStories", () => {
  it("takes at most two stories per publisher while others exist", () => {
    const pool = [...Array.from({ length: 5 }, () => story({ source: "Big Wire" })), story(), story(), story()];
    const { chosen } = chooseStories(pool, "desk-cyber", 5, { history: {}, now: NOW, random: noShuffle });
    expect(chosen).toHaveLength(5);
    expect(chosen.filter((item) => item.source === "Big Wire")).toHaveLength(2);
  });

  it("shows one story per CVE", () => {
    const pool = [
      story({ title: "Attackers exploit CVE-2026-1111 in mail servers" }),
      story({ title: "Patch now: cve-2026-1111 under active attack" }),
      story({ title: "A different and unrelated security story" }),
    ];
    const { chosen } = chooseStories(pool, "desk-cyber", 2, { history: {}, now: NOW, random: noShuffle });
    expect(chosen.filter((item) => topicOf(item) === "cve-2026-1111")).toHaveLength(1);
  });

  it("alternates Cybersecurity and Technology on Home's world band", () => {
    const pool = [...Array.from({ length: 4 }, () => story({ desk: "cyber" })), ...Array.from({ length: 4 }, () => story({ desk: "tech" }))];
    const { chosen } = chooseStories(pool, "home-global", 6, { history: {}, now: NOW, random: noShuffle });
    expect(chosen.map((item) => item.desk)).toEqual(["cyber", "tech", "cyber", "tech", "cyber", "tech"]);
  });

  it("does not repeat the previous visit's set when there are enough others", () => {
    const pool = Array.from({ length: 12 }, () => story());
    const first = chooseStories(pool, "desk-cyber", 6, { history: {}, now: NOW });
    const second = chooseStories(pool, "desk-cyber", 6, { history: { "desk-cyber": first.entry }, now: NOW });
    expect(second.chosen.filter((item) => first.chosen.includes(item))).toHaveLength(0);
  });

  it("prefers fresh stories with a picture", () => {
    const old = story({ publishedAt: new Date(NOW - 15 * 86_400_000).toISOString() });
    const noPicture = story({ image: null });
    const best = story();
    expect(chooseStories([old, noPicture, best], "desk-cyber", 1, { history: {}, now: NOW }).chosen[0]).toBe(best);
  });

  it("always picks stories with a picture before any without one", () => {
    // Even an older, already-seen pictured story beats a fresh one without.
    const pictured = [story({ publishedAt: new Date(NOW - 10 * 86_400_000).toISOString() }), story()];
    const bare = Array.from({ length: 4 }, () => story({ image: null }));
    const history = { "desk-cyber": { previous: [], order: [pictured[0].id] } };
    const chosen = chooseStories([...bare, ...pictured], "desk-cyber", 3, { history, now: NOW }).chosen;
    expect(chosen.slice(0, 2).every((item) => item.image)).toBe(true);
    expect(chosen[2].image).toBeNull(); // only then one without, to fill the set
  });

  it("fills the set from what exists when the rules cannot all be met", () => {
    const pool = Array.from({ length: 4 }, () => story({ source: "Only Wire" }));
    expect(chooseStories(pool, "desk-cyber", 4, { history: {}, now: NOW }).chosen).toHaveLength(4);
  });
});

describe("normaliseStory", () => {
  it("drops anything unsafe or out of date", () => {
    expect(normaliseStory(story(), NOW)).not.toBeNull();
    expect(normaliseStory(story({ url: "http://news.example.com/plain" }), NOW)).toBeNull();
    expect(normaliseStory(story({ url: "javascript:alert(1)" }), NOW)).toBeNull();
    expect(normaliseStory(story({ publishedAt: new Date(NOW - 22 * 86_400_000).toISOString() }), NOW)).toBeNull();
    expect(normaliseStory(story({ publishedAt: new Date(NOW + 3_600_000).toISOString() }), NOW)).toBeNull();
    expect(normaliseStory(story({ image: "https://evil.example/x.jpg" }), NOW)?.image).toBeNull();
  });
  it("removes duplicate links and stories without a photo", () => {
    const one = story();
    expect(cleanPool([one, { ...one }], NOW)).toHaveLength(1);
    // A story without a verified photo is never shown.
    expect(cleanPool([story({ image: null })], NOW)).toHaveLength(0);
  });
});

describe("topUp - a Home band always fills up to its count", () => {
  const take = (others: Story[], wanted: number) => others.slice(0, wanted);
  it("keeps a full set frozen", () => {
    const set = Array.from({ length: 6 }, () => story());
    const more = Array.from({ length: 10 }, () => story());
    expect(topUp(set, [...set, ...more], 6, take)).toBe(set);
  });
  it("fills a short set (chosen from a small saved pool) once more headlines arrive, keeping what is shown", () => {
    const first = story();
    const arrived = [first, ...Array.from({ length: 12 }, () => story())];
    const filled = topUp([first], arrived, 6, take);
    expect(filled).toHaveLength(6);
    expect(filled[0]).toBe(first);
    expect(new Set(filled).size).toBe(6);
  });
  it("waits while there are no headlines, and never asks for more than exist", () => {
    expect(topUp([], [], 6, take)).toEqual([]);
    const three = Array.from({ length: 3 }, () => story());
    expect(topUp([], three, 6, take)).toHaveLength(3);
  });
});
