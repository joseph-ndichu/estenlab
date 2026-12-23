// ---------------------------------------------------------------------------
// news-refresh.ts - reads the news feeds and saves new stories to D1.
//
// It runs in GitHub Actions every 20 minutes (.github/workflows/news.yml)
// because the free Workers plan gives a Worker only 10 ms of CPU per run: too
// little to read 38 feeds. It uses the same publisher list and feed readers as
// the VPS version (server/src/news), and talks to D1 through wrangler.
//
// Needs CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID in the environment.
// Add --local to test against the local database instead.
// ---------------------------------------------------------------------------

import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { newsRules } from "../../shared/site.js";
import { articleImage, isAdvert, parseFeed, parseWordPress, type Story } from "../../server/src/news/parse.js";
import { allowedUrl, safeFetch } from "../../server/src/news/safeFetch.js";
import { findPublisher, newsLimits, publishers, type Publisher } from "../../server/src/news/sources.js";

const DATABASE = "estenlab";
const where = process.argv.includes("--local") ? "--local" : "--remote";
const FEED_ACCEPT = "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9";
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const wranglerPath = path.join(projectRoot, "worker", "node_modules", "wrangler", "bin", "wrangler.js");
const wranglerConfig = path.join(projectRoot, where === "--local" ? "wrangler.jsonc" : "worker/wrangler.jsonc");
const sqlFile = path.join(projectRoot, "worker", "news.sql");

const q = (value: string | number | null): string =>
  value === null ? "null" : typeof value === "number" ? String(value) : `'${value.replace(/'/g, "''")}'`;

const wrangler = (...args: string[]) =>
  execFileSync(process.execPath, [wranglerPath, "--config", wranglerConfig, "d1", "execute", DATABASE, where, ...args], {
    cwd: projectRoot,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });

function select<T>(sql: string): T[] {
  const output = wrangler("--json", "--command", sql);
  const parsed = JSON.parse(output.slice(output.indexOf("["))) as Array<{ results: T[] }>;
  return parsed[0]?.results ?? [];
}

async function loadPublisher(publisher: Publisher): Promise<Story[]> {
  const options = { timeoutMs: newsLimits.feedTimeoutMs, maxBytes: newsLimits.feedBytes };
  if (publisher.api) {
    try {
      const url = new URL(publisher.api);
      url.searchParams.set("per_page", "20");
      url.searchParams.set("_embed", "wp:featuredmedia,wp:term");
      url.searchParams.set("_fields", "link,date_gmt,title,excerpt,_links,_embedded");
      const response = await safeFetch(url.href, publisher.hosts, { ...options, accept: "application/json" });
      const stories = parseWordPress(JSON.parse(response.body.toString("utf8")), publisher);
      if (stories.length) return stories;
    } catch {
      /* the RSS feed is the backup */
    }
  }
  const feeds = [publisher.feed, ...(publisher.moreFeeds ?? [])];
  const results = await Promise.allSettled(
    feeds.map(async (feed) => {
      const response = await safeFetch(feed, publisher.hosts, { ...options, accept: FEED_ACCEPT });
      return parseFeed(response.body.toString("utf8"), publisher);
    }),
  );
  const failed = results.find((result) => result.status === "rejected");
  if (failed && results.every((result) => result.status === "rejected")) throw (failed as PromiseRejectedResult).reason;
  const stories = new Map<string, Story>();
  for (const result of results) if (result.status === "fulfilled") for (const story of result.value) stories.set(story.fingerprint, story);
  return [...stories.values()];
}

// Is this address a real picture we can show? (type, size and header bytes)
async function pictureWorks(address: string, publisher: Publisher): Promise<boolean> {
  try {
    const { body, contentType } = await safeFetch(address, publisher.imageHosts, {
      timeoutMs: newsLimits.imageTimeoutMs,
      maxBytes: newsLimits.imageBytes,
      accept: "image/avif,image/webp,image/png,image/jpeg,image/gif",
    });
    if (!/^image\/(?:jpeg|png|webp|gif|avif)/i.test(contentType)) return false;
    const b = body;
    const ascii = (from: number, to: number) => b.subarray(from, to).toString("latin1");
    return (
      (b[0] === 0xff && b[1] === 0xd8) ||
      (b[0] === 0x89 && ascii(1, 4) === "PNG") ||
      (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") ||
      ascii(0, 3) === "GIF" ||
      ascii(4, 8) === "ftyp"
    );
  } catch {
    return false;
  }
}

async function eachLimited<T>(items: T[], limit: number, task: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => { while (next < items.length) await task(items[next++]); }));
}

async function main() {
  const known = new Map<string, { image_url: string | null; image_tried: number }>();
  for (const row of select<{ fingerprint: string; image_url: string | null; image_tried: number }>(
    "select fingerprint, image_url, image_tried from news_items",
  )) known.set(row.fingerprint, row);

  const statements: string[] = [];
  const sources: string[] = [];
  const now = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  const fresh: Array<{ story: Story; publisher: Publisher; exists: boolean }> = [];

  await eachLimited(publishers, 5, async (publisher) => {
    try {
      const stories = (await loadPublisher(publisher)).filter((story) => !isAdvert(story.title, story.url));
      for (const story of stories) {
        const row = known.get(story.fingerprint);
        if (!row || (!row.image_url && !row.image_tried)) fresh.push({ story, publisher, exists: Boolean(row) });
      }
      sources.push(`insert into news_sources (publisher_id, last_attempt_at, last_success_at, last_error) values (${q(publisher.id)}, ${q(now)}, ${q(now)}, null)
        on conflict (publisher_id) do update set last_attempt_at = excluded.last_attempt_at, last_success_at = excluded.last_success_at, last_error = null;`);
      console.log(`${publisher.name}: ${stories.length} stories`);
    } catch (error) {
      const message = (error instanceof Error ? error.message : String(error)).slice(0, 200);
      sources.push(`insert into news_sources (publisher_id, last_attempt_at, last_error) values (${q(publisher.id)}, ${q(now)}, ${q(message)})
        on conflict (publisher_id) do update set last_attempt_at = excluded.last_attempt_at, last_error = excluded.last_error;`);
      console.log(`${publisher.name}: FAILED (${message})`);
    }
  });

  // Pictures: a story is saved with its picture address only once that picture was checked.
  let probes = 0;
  let checked = 0;
  await eachLimited(fresh, 4, async ({ story, publisher, exists }) => {
    let address = story.imageUrl;
    if (!address && probes < newsLimits.pageProbesPerRun) {
      probes += 1;
      try {
        const page = await safeFetch(story.url, publisher.hosts, { timeoutMs: newsLimits.pageTimeoutMs, maxBytes: newsLimits.pageBytes, accept: "text/html" });
        address = articleImage(page.body.toString("utf8"), publisher, story.url);
      } catch {
        /* a text-only story is better than a substitute photograph */
      }
    } else if (!address) {
      if (!exists) address = null; // probe budget used up: try again next run (stays untried)
      else return;
    }
    let working: string | null = null;
    if (address && checked < newsLimits.picturesPerRun) {
      checked += 1;
      if (await pictureWorks(address, publisher)) working = allowedUrl(address, publisher.imageHosts);
    }
    const tried = address !== null || probes < newsLimits.pageProbesPerRun ? 1 : 0;
    if (exists) {
      statements.push(`update news_items set image_url = ${q(working)}, image_tried = ${tried} where fingerprint = ${q(story.fingerprint)};`);
    } else {
      statements.push(
        `insert or ignore into news_items (fingerprint, title, url, source, publisher_id, desk, region, published_at, image_url, image_tried)
         values (${q(story.fingerprint)}, ${q(story.title)}, ${q(story.url)}, ${q(story.source)}, ${q(story.publisherId)}, ${q(story.desk)},
                 ${q(story.region)}, ${q(story.publishedAt.replace(/\.\d{3}Z$/, "Z"))}, ${q(working)}, ${tried});`,
      );
    }
  });

  // Tidy up: keep the newest stories of each desk, nothing older than the news window.
  for (const [region, desk, keep] of [
    ["global", "cyber", newsLimits.keep.globalPerDesk],
    ["global", "tech", newsLimits.keep.globalPerDesk],
    ["Kenya", "cyber", newsLimits.keep.kenyaPerDesk],
    ["Kenya", "tech", newsLimits.keep.kenyaPerDesk],
  ] as const) {
    statements.push(
      `delete from news_items where region = ${q(region)} and desk = ${q(desk)} and id not in (
         select id from news_items where region = ${q(region)} and desk = ${q(desk)} order by published_at desc limit ${keep});`,
    );
  }
  statements.push(`delete from news_items where published_at < ${q(new Date(Date.now() - newsRules.recentDays * 86_400_000).toISOString().replace(/\.\d{3}Z$/, "Z"))};`);
  statements.push(`delete from news_items where publisher_id not in (${publishers.map((p) => q(p.id)).join(", ")});`);
  void findPublisher;

  writeFileSync(sqlFile, [...sources, ...statements].join("\n") + "\n");
  wrangler("--file", sqlFile);
  console.log(`Saved: ${statements.filter((s) => s.startsWith("insert")).length} new stories, ${fresh.length} considered.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
