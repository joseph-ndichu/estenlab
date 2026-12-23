// ---------------------------------------------------------------------------
// news/parse.ts - turn a raw feed into clean, checked stories.
//
//   parseFeed       RSS 2.0 and Atom (read with fast-xml-parser)
//   parseWordPress  the WordPress JSON some Kenyan publishers offer
//   makeStory       the rules every story must pass (v1's rules):
//                   - a real title (12+ characters), cut to 250
//                   - an https link on the publisher's own site, without
//                     tracking parameters (utm_, fbclid, gclid)
//                   - a real date: never invented, not in the future, not
//                     older than 2 days (newsRules.recentDays)
//                   - no sponsored posts or shopping deals
//                   - tech publishers: tech in the headline or topic
//                     labels, and no shopping posts
//                   - Kenya publishers: about Kenya AND tech/security
//   articleImage    the og:image of an article page (a missing picture)
//
// Finally every story is checked by a Zod schema before it can be stored.
// We never store article bodies: headline + link + source + date only.
// ---------------------------------------------------------------------------

import { createHash } from "node:crypto";
import { XMLParser } from "fast-xml-parser";
import { z } from "zod";
import { newsRules } from "../../../shared/site.js";
import { allowedUrl } from "./safeFetch.js";
import {
  cyberTerms, kenyaTerms, looseTopics, newsLimits, shoppingTitle, shoppingTopics, techTerms, type Publisher,
} from "./sources.js";
import { decode, plain } from "./text.js";

// ---- The shape of a stored story --------------------------------------------

export const storySchema = z.object({
  fingerprint: z.string().regex(/^[a-f0-9]{32}$/),
  title: z.string().min(12).max(250),
  url: z.string().startsWith("https://").max(2000),
  source: z.string().min(1).max(60),
  publisherId: z.string().min(1).max(60),
  desk: z.enum(["cyber", "tech"]),
  region: z.enum(["global", "Kenya"]),
  publishedAt: z.iso.datetime(),
  imageUrl: z.string().startsWith("https://").max(2000).nullable(),
});

export type Story = z.infer<typeof storySchema>;

// A stable 32-character id made from the link: one story, one row.
export function fingerprint(url: string): string {
  return createHash("sha256").update(url).digest("hex").slice(0, 32);
}

// ---- Helpers ------------------------------------------------------------------

// Match a term as a whole word when it is short ("ai", "app") or ends in
// "$" ("intel$" is not "intelligence"), otherwise at the start of a word
// ("vulnerabil" matches "vulnerability", but "mobile" not "automobile").
function hasTerms(text: string, terms: string[]): boolean {
  return terms.some((entry) => {
    const whole = entry.length <= 4 || entry.endsWith("$");
    const term = entry.replace(/\$$/, "");
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const end = whole ? "(?:$|[^a-z0-9])" : "";
    // eslint-disable-next-line security/detect-non-literal-regexp -- our own term list, escaped
    return new RegExp(`(?:^|[^a-z0-9])${escaped}${end}`, "i").test(text);
  });
}

// The publisher's topic labels without the ones too general to count.
function usefulTopics(topics: string): string {
  return topics
    .split(/\s*\|\s*/)
    .filter((topic) => !looseTopics.includes(topic.trim().toLowerCase()))
    .join(" | ")
    .toLowerCase();
}

function isShopping(title: string, topics: string): boolean {
  return shoppingTitle.test(title) || shoppingTopics.test(topics);
}

// A global tech-desk story: about technology in its headline or topic
// labels, and not a shopping post.
export function isTechStory(title: string, topics = ""): boolean {
  if (isShopping(title, topics)) return false;
  const text = `${title} | ${usefulTopics(topics)}`.toLowerCase();
  return hasTerms(text, techTerms) || hasTerms(text, cyberTerms) || /artificial intelligence|\bsecurity\b|computing|software|hardware|gadgets|accessories|wearables|phones|robotics|semiconductors|biz & it/.test(text);
}

// Which desk a Kenyan publisher's story belongs to, or null to skip it.
// Kenya may be named anywhere in the story, but the tech or security topic
// must be in the headline or the topic labels (article text mentions
// "app" or "digital" in almost any story).
export function classifyKenya(title: string, context: string, topics = ""): "cyber" | "tech" | null {
  if (!hasTerms(`${title} ${context} ${topics}`.toLowerCase(), kenyaTerms)) return null;
  if (isShopping(title, topics)) return null;
  const text = `${title} | ${usefulTopics(topics)}`.toLowerCase();
  // These words are too general alone ("fraud" in a court story); they count
  // as security only when the story is also about technology.
  const broad = ["fraud", "scam", "privacy", "patch", "credential"];
  const strong = cyberTerms.filter((term) => !broad.includes(term));
  if (hasTerms(text, strong) || (hasTerms(text, broad) && hasTerms(text, techTerms))) return "cyber";
  return hasTerms(text, techTerms) || /\btechnology\b/.test(text) ? "tech" : null;
}

// The article link: https, the publisher's own (non-feed) host, no tracking.
function articleUrl(value: unknown, publisher: Publisher): string | null {
  const hosts = publisher.hosts.filter((host) => !host.startsWith("feeds."));
  const url = allowedUrl(decode(value), hosts, publisher.feed);
  if (!url) return null;
  const clean = new URL(url);
  for (const key of [...clean.searchParams.keys()]) if (/^(utm_|fbclid|gclid)/i.test(key)) clean.searchParams.delete(key);
  return clean.href;
}

// A picture address: https, the publisher's image hosts, and not a logo,
// avatar, placeholder, favicon or vector file.
export function imageUrl(value: unknown, publisher: Publisher, base?: string): string | null {
  const url = allowedUrl(decode(value), publisher.imageHosts, base ?? publisher.feed);
  if (!url) return null;
  return /(?:\.(?:svg|ico)(?:\?|$)|\/[^/?]*(?:logo|avatar|placeholder|favicon)[^/?]*(?:\?|$))/i.test(url) ? null : url;
}

function attribute(tag: string, name: string): string {
  // eslint-disable-next-line security/detect-non-literal-regexp -- name is one of our own attribute names
  return new RegExp(`\\b${name}\\s*=\\s*(["'])([\\s\\S]*?)\\1`, "i").exec(tag)?.[2] ?? "";
}

// The first usable <img> inside a story's HTML, skipping tiny tracking pixels.
function firstImageInHtml(html: string, publisher: Publisher, base: string): string | null {
  for (const match of decode(html).matchAll(/<img\b[^>]*>/gi)) {
    const tag = match[0];
    if (/\b(?:height|width)\s*=\s*["']?(?:[0-9]|[1-5][0-9])["'\s>]/i.test(tag)) continue;
    const found = imageUrl(attribute(tag, "src") || attribute(tag, "data-src"), publisher, base);
    if (found) return found;
  }
  return null;
}

// ---- Adverts ------------------------------------------------------------------

// Shopping and advertising posts some publishers mix into their feeds.
// The news job also uses this rule to clear any already stored (job.ts).
const ADVERT_TITLE =
  /\bsponsored\b|\bpromo codes?\b|\bcoupons?\b|\bcoupon codes?\b|\b\d+(?:%| percent) off\b|\$\d+ off\b|\bsave up to \d+|\bbest .{0,40}\bdeals?\b/i;
const ADVERT_PATH = /\/(?:deals|offers|sponsored|coupons?)\/|promo-codes?|coupons?|-sale-/i;

export function isAdvert(title: string, url: string): boolean {
  return ADVERT_TITLE.test(title) || ADVERT_PATH.test(new URL(url).pathname);
}

// ---- The story rules ----------------------------------------------------------

type RawStory = {
  title: unknown;
  url: unknown;
  publishedAt: unknown;
  context: unknown;
  topics?: string; // the publisher's own topic labels, "A | B"
  image: string | null;
};

export function makeStory(raw: RawStory, publisher: Publisher, now = Date.now()): Story | null {
  const title = plain(raw.title, 250);
  const url = articleUrl(raw.url, publisher);
  const published = Date.parse(String(raw.publishedAt ?? ""));

  if (!url || title.length < 12 || !Number.isFinite(published)) return null;
  // Never invent a date, never show a future-dated or old story.
  if (published > now + 5 * 60_000 || published < now - newsRules.recentDays * 86_400_000) return null;
  // No advertising, shopping deals or coupon pages.
  if (isAdvert(title, url)) return null;

  const context = plain(
    String(raw.context ?? "").replace(/<p>\s*The post[\s\S]*?appeared first on[\s\S]*?<\/p>/gi, ""),
    1800,
  ).replace(/The post .+ appeared first on .+$/i, "");

  const topics = plain(raw.topics ?? "", 600);
  const desk =
    publisher.desk === "kenya"
      ? classifyKenya(title, context, topics)
      : publisher.desk === "tech" && !isTechStory(title, topics)
        ? null
        : publisher.desk;
  if (!desk) return null;

  const story = {
    fingerprint: fingerprint(url),
    title,
    url,
    source: publisher.name,
    publisherId: publisher.id,
    desk,
    region: publisher.desk === "kenya" ? "Kenya" : "global",
    publishedAt: new Date(published).toISOString(),
    imageUrl: raw.image ? imageUrl(raw.image, publisher, url) : null,
  };
  const checked = storySchema.safeParse(story);
  return checked.success ? checked.data : null;
}

// ---- RSS / Atom ---------------------------------------------------------------

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  // Entity expansion is the classic "XML bomb". We decode entities ourselves.
  processEntities: false,
  htmlEntities: false,
  parseTagValue: false, // keep every value as text
  parseAttributeValue: false,
  trimValues: true,
});

type Node = Record<string, unknown>;

const asArray = <T>(value: T | T[] | undefined | null): T[] => (value == null ? [] : Array.isArray(value) ? value : [value]);

function text(value: unknown): string {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (value && typeof value === "object" && "#text" in value) return String((value as Node)["#text"] ?? "");
  return "";
}

function attr(value: unknown, name: string): string {
  return value && typeof value === "object" ? String((value as Node)[`@_${name}`] ?? "") : "";
}

// The article link of an RSS item or Atom entry.
function linkOf(item: Node): string {
  const original = text(item["feedburner:origLink"]);
  if (original) return original;
  const links = asArray(item.link);
  for (const link of links) {
    if (typeof link === "string" && link.trim()) return link; // RSS <link>url</link>
    const rel = attr(link, "rel");
    if (attr(link, "href") && (!rel || rel === "alternate")) return attr(link, "href"); // Atom
  }
  return text(item.guid).startsWith("https://") ? text(item.guid) : "";
}

// The story's own picture: media tags, an image enclosure, or an <img> in it.
function pictureOf(item: Node, content: string, publisher: Publisher, base: string): string | null {
  const candidates = [
    ...asArray(item["media:content"] as unknown),
    ...asArray(item["media:thumbnail"] as unknown),
    ...asArray((item["media:group"] as Node | undefined)?.["media:content"] as unknown),
    ...asArray(item.enclosure as unknown).filter((entry) => /^image\//i.test(attr(entry, "type")) || !attr(entry, "type")),
  ];
  for (const entry of candidates) {
    const width = Number(attr(entry, "width"));
    if (width && width < 60) continue;
    const found = imageUrl(attr(entry, "url"), publisher, base);
    if (found) return found;
  }
  return firstImageInHtml(content, publisher, base);
}

export function parseFeed(xml: string, publisher: Publisher, now = Date.now()): Story[] {
  if (typeof xml !== "string" || xml.length > newsLimits.feedBytes) return [];
  // Refuse a document type definition or entity in the feed's header
  // (before <rss>/<feed>): feeds never need one, and it is how XML bombs
  // work. The same words inside an article's HTML content are harmless text.
  const rootAt = xml.search(/<(?:rss|feed|rdf:RDF)\b/i);
  if (rootAt < 0 || /<!DOCTYPE|<!ENTITY/i.test(xml.slice(0, rootAt))) return [];
  if (/<!ENTITY/i.test(xml)) return [];
  let document: Node;
  try {
    document = parser.parse(xml) as Node;
  } catch {
    return [];
  }
  const rss = (document.rss as Node | undefined)?.channel as Node | undefined;
  const atom = document.feed as Node | undefined;
  const rdf = document["rdf:RDF"] as Node | undefined;
  const items = asArray((rss?.item ?? atom?.entry ?? rdf?.item) as Node | Node[] | undefined);

  const stories: Story[] = [];
  for (const item of items) {
    const url = linkOf(item);
    const content = text(item["content:encoded"]) || text(item.content) || text(item.description) || text(item.summary);
    const categories = asArray(item.category as unknown).map((entry) => text(entry) || attr(entry, "term")).join(" | ");
    const story = makeStory(
      {
        title: text(item.title),
        url,
        publishedAt: text(item.pubDate) || text(item.published) || text(item.updated) || text(item["dc:date"]),
        context: content,
        topics: categories,
        image: pictureOf(item, content, publisher, decode(url) || publisher.feed),
      },
      publisher,
      now,
    );
    if (story) stories.push(story);
    if (stories.length >= newsLimits.itemsPerPublisher) break;
  }
  return stories;
}

// ---- WordPress JSON (Techweez, TechTrendsKE, Tech-ish) ------------------------

type WordPressPost = {
  link?: unknown;
  date_gmt?: unknown;
  title?: { rendered?: unknown };
  excerpt?: { rendered?: unknown };
  _embedded?: {
    "wp:featuredmedia"?: Array<{ source_url?: unknown; media_details?: { sizes?: Record<string, { source_url?: unknown }> } }>;
    "wp:term"?: Array<Array<{ name?: unknown }>>;
  };
};

export function parseWordPress(json: unknown, publisher: Publisher, now = Date.now()): Story[] {
  if (!Array.isArray(json)) return [];
  const stories: Story[] = [];
  for (const post of json.slice(0, 50) as WordPressPost[]) {
    const media = post?._embedded?.["wp:featuredmedia"]?.[0];
    const sizes = media?.media_details?.sizes ?? {};
    const chosen = sizes.medium_large ?? sizes.large ?? sizes.medium;
    const terms = (post?._embedded?.["wp:term"] ?? []).flat().map((term) => String(term?.name ?? "")).join(" | ");
    const dateGmt = typeof post?.date_gmt === "string" ? post.date_gmt.replace(/Z$/, "") + "Z" : "";
    const story = makeStory(
      {
        title: post?.title?.rendered,
        url: post?.link,
        publishedAt: dateGmt, // WordPress gives UTC without a "Z"
        context: String(post?.excerpt?.rendered ?? ""),
        topics: terms,
        image: String(chosen?.source_url ?? media?.source_url ?? "") || null,
      },
      publisher,
      now,
    );
    if (story) stories.push(story);
    if (stories.length >= newsLimits.itemsPerPublisher) break;
  }
  return stories;
}

// ---- A missing picture: the article page's og:image --------------------------

export function articleImage(html: string, publisher: Publisher, articleAddress: string): string | null {
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = match[0];
    const key = attribute(tag, "property") || attribute(tag, "name");
    if (!["og:image", "og:image:secure_url", "twitter:image", "twitter:image:src"].includes(key)) continue;
    const found = imageUrl(attribute(tag, "content"), publisher, articleAddress);
    if (found) return found;
  }
  return null;
}
