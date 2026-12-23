// ---------------------------------------------------------------------------
// news/job.ts - one run of the news engine.
//
// The golden rule: visitors never trigger a fetch. This job runs on a
// schedule, fetches, cleans and stores; the website only reads our copy.
//
//   1. each publisher: download its feed (WordPress JSON first when it has
//      one), parse, validate, store new stories. A failing publisher is
//      logged and skipped - its earlier stories stay on the site.
//   2. pictures: for the newest stories without one, download and verify
//      the article's own picture (or find it in the article's og:image),
//      and re-encode it as a small WebP; older pictures are converted a
//      batch per run
//   3. tidy up: keep the newest stories per desk, drop anything older than
//      2 days (newsRules.recentDays) or from a removed publisher, delete
//      pictures no story uses.
// ---------------------------------------------------------------------------

import { newsRules } from "../../../shared/site.js";
import { newsQuery } from "../db.js";
import { describeError, log } from "../http/logger.js";
import { optimiseStored, removeUnusedImages, storedImages, storeImage } from "./images.js";
import { articleImage, isAdvert, parseFeed, parseWordPress, type Story } from "./parse.js";
import { safeFetch } from "./safeFetch.js";
import { findPublisher, newsLimits, publishers, type Publisher } from "./sources.js";

export type SourceResult = { publisher: string; stories: number; added: number; error?: string };
export type JobResult = { sources: SourceResult[]; pictures: number; removed: number };

const FEED_ACCEPT = "application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9";

// ---- 1. Fetch one publisher ---------------------------------------------------

export async function loadPublisher(publisher: Publisher): Promise<Story[]> {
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
      /* The same publisher's RSS feed is the backup. */
    }
  }

  // The main feed, plus any extra sections. One failing section is fine
  // while another works; the publisher fails only when all of them do.
  const feeds = [publisher.feed, ...(publisher.moreFeeds ?? [])];
  const results = await Promise.allSettled(
    feeds.map(async (feed) => {
      const response = await safeFetch(feed, publisher.hosts, { ...options, accept: FEED_ACCEPT });
      return parseFeed(response.body.toString("utf8"), publisher);
    }),
  );
  const failed = results.find((result) => result.status === "rejected");
  if (failed && results.every((result) => result.status === "rejected")) throw failed.reason;
  // A story in two sections is kept once.
  const stories = new Map<string, Story>();
  for (const result of results) {
    if (result.status === "fulfilled") for (const story of result.value) stories.set(story.fingerprint, story);
  }
  return [...stories.values()];
}

// Insert new stories. An existing story is never changed (its date is never
// reset to look new); only a missing picture address may be filled in.
async function saveStories(stories: Story[]): Promise<number> {
  let added = 0;
  for (const story of stories) {
    const rows = await newsQuery<{ inserted: boolean }>(
      `insert into news_items (fingerprint, title, url, source, publisher_id, desk, region, published_at, image_url)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       on conflict (fingerprint) do update set image_url = excluded.image_url
         where news_items.image_url is null and excluded.image_url is not null and news_items.image_file is null
       returning (xmax = 0) as inserted`,
      [story.fingerprint, story.title, story.url, story.source, story.publisherId, story.desk, story.region,
        story.publishedAt, story.imageUrl],
    );
    if (rows[0]?.inserted) added += 1;
  }
  return added;
}

async function recordSource(publisherId: string, error: string | null): Promise<void> {
  await newsQuery(
    `insert into news_sources (publisher_id, last_attempt_at, last_success_at, last_error)
     values ($1, now(), case when $2::text is null then now() end, $2)
     on conflict (publisher_id) do update set
       last_attempt_at = now(),
       last_success_at = case when $2::text is null then now() else news_sources.last_success_at end,
       last_error = $2`,
    [publisherId, error],
  );
}

// ---- 2. Pictures ----------------------------------------------------------------

// Run `task` over `items`, at most `limit` at a time.
async function eachLimited<T>(items: T[], limit: number, task: (item: T) => Promise<void>): Promise<void> {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) await task(items[next++]);
  });
  await Promise.all(workers);
}

// A stored headline whose picture file has gone missing gets its picture
// fetched again (instead of being shown without one).
async function repairMissingPictures(): Promise<void> {
  const present = await storedImages(undefined, true);
  const rows = await newsQuery<{ fingerprint: string }>("select fingerprint from news_items where image_file is not null");
  const missing = rows.map((row) => row.fingerprint).filter((fingerprint) => !present.has(fingerprint));
  if (missing.length) {
    await newsQuery("update news_items set image_file = null, image_tried = false where fingerprint = any($1::text[])", [missing]);
  }
}

async function fetchPictures(): Promise<number> {
  await repairMissingPictures();
  // Take turns between publishers (each one's newest first), so a busy
  // publisher cannot use up the whole run and leave others without pictures.
  const waiting = await newsQuery<{ fingerprint: string; url: string; publisher_id: string; image_url: string | null }>(
    `select fingerprint, url, publisher_id, image_url from (
       select fingerprint, url, publisher_id, image_url, published_at,
              row_number() over (partition by publisher_id order by published_at desc) as turn
         from news_items where image_file is null and not image_tried) waiting
      order by turn, published_at desc limit $1`,
    [newsLimits.picturesPerRun],
  );

  let stored = 0;
  let probes = 0;
  await eachLimited(waiting, 4, async (item) => {
    const publisher = findPublisher(item.publisher_id);
    if (!publisher) return;
    let address = item.image_url;

    // No picture in the feed: look for the article page's own og:image.
    if (!address && probes < newsLimits.pageProbesPerRun) {
      probes += 1;
      try {
        const page = await safeFetch(item.url, publisher.hosts, {
          timeoutMs: newsLimits.pageTimeoutMs,
          maxBytes: newsLimits.pageBytes,
          accept: "text/html",
        });
        address = articleImage(page.body.toString("utf8"), publisher, item.url);
      } catch {
        /* A text-only story is better than a substitute photograph. */
      }
    } else if (!address) {
      return; // probe budget used up: try again next run
    }

    const file = address ? await storeImage(item.fingerprint, address, publisher) : null;
    if (file) stored += 1;
    await newsQuery(
      `update news_items set image_url = coalesce(image_url, $2), image_file = $3, image_tried = true
        where fingerprint = $1`,
      [item.fingerprint, address, file],
    );
  });
  return stored;
}

// Pictures saved before they were re-encoded for the cards are converted a
// batch per run (newest first), until all are small WebP files.
const OPTIMISE_PER_RUN = 120;
async function optimiseOldPictures(): Promise<number> {
  const rows = await newsQuery<{ fingerprint: string; image_file: string }>(
    "select fingerprint, image_file from news_items where image_file is not null order by published_at desc",
  );
  let converted = 0;
  for (const row of rows) {
    if (converted >= OPTIMISE_PER_RUN) break;
    const next = await optimiseStored(row.image_file);
    if (!next) continue;
    converted += 1;
    await newsQuery("update news_items set image_file = $2 where fingerprint = $1", [row.fingerprint, next]);
  }
  return converted;
}

// ---- 3. Tidy up -------------------------------------------------------------------

async function prune(): Promise<number> {
  const desks: Array<[string, string, number]> = [
    ["global", "cyber", newsLimits.keep.globalPerDesk],
    ["global", "tech", newsLimits.keep.globalPerDesk],
    ["Kenya", "cyber", newsLimits.keep.kenyaPerDesk],
    ["Kenya", "tech", newsLimits.keep.kenyaPerDesk],
  ];
  for (const [region, desk, keep] of desks) {
    await newsQuery(
      `delete from news_items where region = $1 and desk = $2 and id not in (
         select id from news_items where region = $1 and desk = $2 order by published_at desc limit $3)`,
      [region, desk, keep],
    );
  }
  await newsQuery("delete from news_items where published_at < now() - make_interval(days => $1)", [newsRules.recentDays]);
  // Stories from a publisher that has been removed from sources.ts.
  await newsQuery("delete from news_items where not (publisher_id = any($1::text[]))", [publishers.map((p) => p.id)]);
  // Adverts stored before the advert rule caught them (the same isAdvert
  // rule that filters new stories, so there is only one rule to maintain).
  const stored = await newsQuery<{ id: string; title: string; url: string }>("select id, title, url from news_items");
  const adverts = stored.filter((row) => isAdvert(row.title, row.url)).map((row) => row.id);
  if (adverts.length) await newsQuery("delete from news_items where id = any($1::bigint[])", [adverts]);

  const used = await newsQuery<{ image_file: string }>("select image_file from news_items where image_file is not null");
  return removeUnusedImages(new Set(used.map((row) => row.image_file)));
}

// ---- The whole run --------------------------------------------------------------

export async function runNewsJob(): Promise<JobResult> {
  const sources: SourceResult[] = [];
  for (const publisher of publishers) {
    try {
      const stories = await loadPublisher(publisher);
      const added = await saveStories(stories);
      await recordSource(publisher.id, null);
      sources.push({ publisher: publisher.name, stories: stories.length, added });
    } catch (error) {
      const message = describeError(error).slice(0, 200);
      await recordSource(publisher.id, message).catch(() => {});
      sources.push({ publisher: publisher.name, stories: 0, added: 0, error: message });
      log("warn", "news source failed", { publisher: publisher.id, error: message });
    }
  }
  const pictures = await fetchPictures();
  const optimised = await optimiseOldPictures();
  if (optimised) log("info", "news pictures re-encoded for the cards", { optimised });
  const removed = await prune();
  return { sources, pictures, removed };
}
