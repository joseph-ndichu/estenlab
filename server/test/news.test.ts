// The news engine's safety rules: what may be fetched, stored and shown.

import { Readable } from "node:stream";
import zlib from "node:zlib";
import { describe, expect, it } from "vitest";
import { sniffImage } from "../src/news/images.js";
import { articleImage, classifyKenya, isAdvert, isTechStory, parseFeed, parseWordPress } from "../src/news/parse.js";
import { allowedUrl, isPublicAddress, readBody } from "../src/news/safeFetch.js";
import { findPublisher, publishers } from "../src/news/sources.js";
import { plain } from "../src/news/text.js";

const darkReading = findPublisher("dark-reading")!;
const verge = findPublisher("verge")!;
const techIsh = findPublisher("tech-ish")!;
const NOW = Date.parse("2026-11-03T12:00:00Z");
const recent = new Date(NOW - 3_600_000).toUTCString();

describe("allowedUrl - only https addresses on the allowlist", () => {
  const hosts = ["tech-ish.com"];
  it.each([
    "http://tech-ish.com/x",
    "https://127.0.0.1/",
    "https://[::1]/",
    "https://localhost/",
    "https://x.tech-ish.com/",
    "https://user:pass@tech-ish.com/",
    "https://tech-ish.com:8443/",
    "https://tech-ish.com.attacker.invalid/",
    "javascript:alert(1)",
    "",
  ])("refuses %s", (url) => expect(allowedUrl(url, hosts)).toBeNull());

  it("accepts the allowlisted host and drops the #fragment", () => {
    expect(allowedUrl("https://tech-ish.com/news#one", hosts)).toBe("https://tech-ish.com/news");
  });
});

describe("isPublicAddress - private networks are never contacted", () => {
  it.each(["10.1.2.3", "127.0.0.1", "169.254.169.254", "172.20.0.1", "192.168.1.1", "100.64.0.1", "0.0.0.0", "::1", "fd00::1", "fe80::1", "::ffff:10.0.0.1", "::ffff:7f00:1", "::", "::127.0.0.1", "::7f00:1", "0:0:0:0:0:0:0:1", "2002:7f00:1::", "2002:a9fe:a9fe::1", "2001:0:4136:e378::1", "fec0::1", "64:ff9b::a00:1", "2001:db8::1", "ff02::1"])(
    "%s is private",
    (address) => expect(isPublicAddress(address)).toBe(false),
  );
  it.each(["8.8.8.8", "104.16.0.1", "2606:4700::1111", "2002:808:808::1", "::ffff:8.8.8.8", "2a00:1450:4001:80b::200e"])("%s is public", (address) => expect(isPublicAddress(address)).toBe(true));
});

describe("plain - publisher text is inert", () => {
  it("removes scripts, tags and decodes entities", () => {
    expect(plain("&lt;script&gt;alert(1)&lt;/script&gt;A &amp; B")).toBe("A & B");
    expect(plain("<b>Patch</b> &amp; pray &#8217;24 &mdash; now &#8212; ok")).toBe("Patch & pray ’24 - now - ok");
  });
});

describe("parseFeed", () => {
  it("refuses document type definitions (XML bombs, external entities)", () => {
    const xml = `<!DOCTYPE rss [<!ENTITY x SYSTEM "file:///etc/passwd">]><rss><channel><item><title>&x; long enough title</title></item></channel></rss>`;
    expect(parseFeed(xml, darkReading, NOW)).toEqual([]);
  });

  it("keeps clean stories and drops unsafe pictures, old, future and sponsored items", () => {
    const xml = `<rss xmlns:media="http://search.yahoo.com/mrss/"><channel>
      <item><title><![CDATA[An actual security headline &amp; evidence]]></title>
        <link>https://www.darkreading.com/news/example?utm_source=rss&amp;id=7</link><pubDate>${recent}</pubDate>
        <description><![CDATA[<img src="https://127.0.0.1/evil.png">]]></description></item>
      <item><title>Picture from the publisher's own image host</title>
        <link>https://www.darkreading.com/news/with-picture</link><pubDate>${recent}</pubDate>
        <media:content url="https://eu-images.contentstack.com/a/photo.jpg" medium="image" /></item>
      <item><title>Plain http link must be dropped entirely</title>
        <link>http://www.darkreading.com/news/insecure</link><pubDate>${recent}</pubDate></item>
      <item><title>A story from three months ago is too old</title>
        <link>https://www.darkreading.com/news/old</link><pubDate>Mon, 03 Aug 2026 09:00:00 GMT</pubDate></item>
      <item><title>A story dated in the future is ignored</title>
        <link>https://www.darkreading.com/news/future</link><pubDate>Mon, 02 Nov 2099 09:00:00 GMT</pubDate></item>
      <item><title>Sponsored: buy our security product today</title>
        <link>https://www.darkreading.com/sponsored/buy</link><pubDate>${recent}</pubDate></item>
      <item><title>A story without any date at all</title><link>https://www.darkreading.com/news/undated</link></item>
    </channel></rss>`;
    const stories = parseFeed(xml, darkReading, NOW);
    expect(stories.map((story) => story.url)).toEqual([
      "https://www.darkreading.com/news/example?id=7",
      "https://www.darkreading.com/news/with-picture",
    ]);
    expect(stories[0]).toMatchObject({ title: "An actual security headline & evidence", imageUrl: null, desk: "cyber", region: "global" });
    expect(stories[1].imageUrl).toBe("https://eu-images.contentstack.com/a/photo.jpg");
  });

  it("reads Atom links and pictures inside the content", () => {
    const atom = `<feed><entry><title>New software delivers a useful capability</title>
      <link rel="alternate" href="https://www.theverge.com/tech/example"/><published>${new Date(NOW - 60_000).toISOString()}</published>
      <content type="html">&lt;img src="https://cdn.vox-cdn.com/photo.jpg"&gt;</content></entry></feed>`;
    const [story] = parseFeed(atom, verge, NOW);
    expect(story.url).toBe("https://www.theverge.com/tech/example");
    expect(story.imageUrl).toBe("https://cdn.vox-cdn.com/photo.jpg");
  });
});

describe("adverts", () => {
  it.each([
    ["Chewy Promo Codes: $20 Off November 2026", "https://www.wired.com/story/chewy-promo-code/"],
    ["Save 30% off a VPN today", "https://www.wired.com/story/vpn/"],
    ["The best laptop deals this week", "https://www.wired.com/story/laptops/"],
    ["Big savings on routers", "https://www.wired.com/coupons/routers/"],
    ["Get 25 Percent Off My Favorite Storage Lockers", "https://www.wired.com/story/mustard-made-sale-october-2026/"],
    ["KitchenAid Promo Codes: Save Up to 20%", "https://www.wired.com/story/exclusive-kitchenaid-promo-code/"],
    ["Hotels.com Coupon Codes for November 2026", "https://www.wired.com/story/hotels-com-coupon/"],
  ])("drops %s", (title, url) => expect(isAdvert(title, url)).toBe(true));
  it.each([
    ["Safaricom signs deal to expand fibre in Nairobi", "https://techweez.com/2026/11/03/fibre/"],
    ["SUSE lays off 1 in 10 workers – citing AI and automation", "https://www.zdnet.com/business/suse-lay-offs/"],
    ["Beware the Slasher: AI Could Kill Off Cybersecurity Pros' Skills", "https://www.darkreading.com/ops/ai-kill-off"],
  ])("keeps real news: %s", (title, url) => expect(isAdvert(title, url)).toBe(false));
});

describe("Technology desk", () => {
  it.each([
    ["Uber and Nuro begin driverless testing of Lucid robotaxis", "Transportation"],
    ["Meta brings its Muse AI assistant directly into Instagram DMs", "AI | Apps | Social"],
    ["One terminal command gave my forgotten Android device a desk job", "Tech | android"],
    ["Commerce Department adds Megaspeed to trade blacklist", "Cybersecurity"],
    ["Database Leaks Expose 3.5 Billion Usernames, Passwords, and Documents", "Security"],
    ["Tri-screen portable monitors aren't for the faint of heart", "Tech | Gadgets"],
    ["Now Firefox can select which sites use its VPN", "Mozilla | Tech"],
  ])("keeps tech: %s", (title, topics) => expect(isTechStory(title, topics)).toBe(true));

  it.each([
    ["Homo erectus lived in the rainforest alongside Denisovans", "Science | anthropology"],
    ["Ukraine sinks Russian warship, strikes cargo ships", "Tech | drone boats"],
    ["Marvel crams every superhero ever into Avengers: Doomsday final trailer", "Culture"],
    ["8 Best Espresso Machines for Home (2026), Tested by Coffee Pros", "Gear | Gear / Buying Guides"],
    ["The Best Lego Gifts of 2026", "Gift Guide"],
    ["Best Early Black Friday MacBook Deals (2026)", "Gear | Gear / Deals"],
    ["Thanksgiving Travel Will Be a Stormy Mess", "Science / Environment"],
    ["Iran intelligence chief resigns", "Politics"],
    ["Samsung's T9 SSD: Argos dropped the price to the cheapest I've seen", "Computing"],
    ["Plaud's AI voice recorder is now at its lowest ever price", "AI"],
    ["How to watch Man City vs Napoli: FREE live streams", "How to Watch Football | Entertainment"],
    ["Raising the stakes for enterprise networks with AI modernization", "Artificial intelligence | sponsored"],
  ])("drops off-topic: %s", (title, topics) => expect(isTechStory(title, topics)).toBe(false));
});

describe("Kenya desk", () => {
  it("needs a Kenyan connection AND a technology or security topic", () => {
    expect(classifyKenya("Kenya secures government PHP systems", "", "Cybersecurity | Kenya")).toBe("cyber");
    expect(classifyKenya("Ministry warns eCitizen users after hacking reports", "")).toBe("cyber");
    expect(classifyKenya("Kenyan operators expand 5G broadband", "Nairobi technology sector")).toBe("tech");
    expect(classifyKenya("Kenya pipeline ownership changes", "Appeared first on TechTrendsKE")).toBeNull();
    expect(classifyKenya("Nairobi roads get a new coat of paint", "Kenyan politics")).toBeNull();
    expect(classifyKenya("A software update in London", "UK cybersecurity news")).toBeNull();
  });

  it("reads the topic from the headline or labels, never the article text", () => {
    expect(classifyKenya("Kenyan Consulate issues notice to citizens marrying in Dubai", "Apply online through the digital app")).toBeNull();
    expect(classifyKenya("Bado Tunapepeta festive giveaway: win electronics", "Kenya Safaricom")).toBeNull();
    expect(classifyKenya("Premium .ke domain bids hit Sh1.33mn", "Kenya", "Business | Technology")).toBe("tech");
    expect(classifyKenya("TECNO MEGAPAD 2 Tablet in Kenya at KSh 29,000", "")).toBe("tech");
    expect(classifyKenya("Bamburi Cement breaks ground on Sh32bn plant in Kwale", "Kenya", "Business | Corporate")).toBeNull();
  });

  it("reads WordPress JSON with the featured picture", () => {
    const post = {
      link: "https://tech-ish.com/new-software-in-kenya/",
      title: { rendered: "New software tools launch in Kenya" },
      date_gmt: new Date(NOW - 60_000).toISOString().replace("Z", ""),
      excerpt: { rendered: "Digital technology in Nairobi." },
      _embedded: {
        "wp:featuredmedia": [{ source_url: "https://tech-ish.com/o.jpg", media_details: { sizes: { medium_large: { source_url: "https://tech-ish.com/o-768.jpg" } } } }],
      },
    };
    const [story] = parseWordPress([post], techIsh, NOW);
    expect(story).toMatchObject({ desk: "tech", region: "Kenya", imageUrl: "https://tech-ish.com/o-768.jpg" });
  });
});

describe("pictures", () => {
  it("finds an article's og:image only on the publisher's image hosts", () => {
    const html = `<meta property="og:image" content="https://evil.example/x.jpg"><meta property="og:image" content="https://eu-images.contentstack.com/y.jpg">`;
    expect(articleImage(html, darkReading, "https://www.darkreading.com/a")).toBe("https://eu-images.contentstack.com/y.jpg");
  });

  it("accepts only real raster images, never SVG or HTML", () => {
    const pad = (bytes: number[]) => Uint8Array.from([...bytes, ...new Array(20).fill(0)]);
    expect(sniffImage(pad([0xff, 0xd8, 0xff]))).toBe("jpg");
    expect(sniffImage(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("png");
    expect(sniffImage(new TextEncoder().encode("<svg onload='attack()'>test</svg>"))).toBeNull();
    expect(sniffImage(new TextEncoder().encode("<!doctype html><script>attack()</script>"))).toBeNull();
  });
});

describe("storedImages - a picture is promised only when its file exists", () => {
  it("lists the fingerprints of the picture files on disk, ignoring anything else", async () => {
    const { mkdtemp, writeFile, rm } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const { storedImages } = await import("../src/news/images.js");
    const folder = await mkdtemp(join(tmpdir(), "tessen-images-"));
    try {
      await writeFile(join(folder, `${"a".repeat(32)}.jpg`), "x");
      await writeFile(join(folder, "notes.txt"), "x");
      const found = await storedImages(folder, true);
      expect([...found]).toEqual(["a".repeat(32)]);
      expect((await storedImages(join(folder, "missing"), true)).size).toBe(0);
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });
});

describe("news pictures are re-encoded for the cards", () => {
  it("shrinks a big picture to a small WebP no wider than the cards, and refuses non-images", async () => {
    const sharp = (await import("sharp")).default;
    const { optimisePicture, PICTURE_WIDTH } = await import("../src/news/images.js");
    // A 2400 x 1600 noisy JPEG (noise compresses badly, like a real photo).
    const noise = Buffer.alloc(2400 * 1600 * 3);
    for (let index = 0; index < noise.length; index++) noise[index] = (index * 2654435761) >>> 24;
    const big = await sharp(noise, { raw: { width: 2400, height: 1600, channels: 3 } }).jpeg({ quality: 95 }).toBuffer();
    const small = await optimisePicture(big);
    expect(small).not.toBeNull();
    const meta = await sharp(small!).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.width).toBe(PICTURE_WIDTH);
    expect(small!.length).toBeLessThan(big.length / 3);
    expect(await optimisePicture(Buffer.from("<svg onload=alert(1)></svg>"))).toBeNull();
  });
  it("converts an old stored picture once, and leaves an optimised one alone", async () => {
    const sharp = (await import("sharp")).default;
    const { mkdtemp, writeFile, readdir, rm } = await import("node:fs/promises");
    const { tmpdir } = await import("node:os");
    const { join } = await import("node:path");
    const { optimiseStored } = await import("../src/news/images.js");
    const folder = await mkdtemp(join(tmpdir(), "tessen-pictures-"));
    try {
      const name = `${"b".repeat(32)}.jpg`;
      await writeFile(join(folder, name), await sharp({ create: { width: 1600, height: 900, channels: 3, background: "#3366cc" } }).jpeg().toBuffer());
      expect(await optimiseStored(name, folder)).toBe(`${"b".repeat(32)}.webp`);
      expect(await readdir(folder)).toEqual([`${"b".repeat(32)}.webp`]); // the old JPEG is gone
      expect(await optimiseStored(`${"b".repeat(32)}.webp`, folder)).toBeNull(); // nothing more to do
    } finally {
      await rm(folder, { recursive: true, force: true });
    }
  });
});

describe("readBody - compressed replies", () => {
  const text = "<rss>".padEnd(5000, "x");
  it.each([
    ["gzip", zlib.gzipSync(text)],
    ["deflate", zlib.deflateSync(text)],
    ["br", zlib.brotliCompressSync(text)],
    ["", Buffer.from(text)],
  ])("unpacks %s", async (encoding, bytes) => {
    expect((await readBody(Readable.from([bytes]), encoding, 10_000)).toString()).toBe(text);
  });

  it("stops a zip bomb at the size limit", async () => {
    const bomb = zlib.gzipSync(Buffer.alloc(50_000_000)); // ~50 KB that unpacks to 50 MB
    await expect(readBody(Readable.from([bomb]), "gzip", 4_000_000)).rejects.toThrow("response too large");
  });

  it("refuses an unknown encoding", async () => {
    await expect(readBody(Readable.from([Buffer.from("x")]), "zstd-weird", 100)).rejects.toThrow("unsupported encoding");
  });
});

describe("publisher list", () => {
  it("has no general news sites", () => {
    const ids = publishers.map((publisher) => publisher.id);
    for (const removed of ["capital-fm", "kenyans", "business-daily"]) expect(ids).not.toContain(removed);
  });

  it("every feed is on the publisher's own allowlist", () => {
    for (const publisher of publishers) {
      for (const feed of [publisher.feed, ...(publisher.moreFeeds ?? []), ...(publisher.api ? [publisher.api] : [])]) {
        expect(allowedUrl(feed, publisher.hosts), `${publisher.id}: ${feed}`).not.toBeNull();
      }
    }
  });

  it("ids are unique", () => {
    expect(new Set(publishers.map((publisher) => publisher.id)).size).toBe(publishers.length);
  });
});
