// ---------------------------------------------------------------------------
// news/sources.ts - the ONLY publishers the news engine may contact.
//
// Hard-coded on purpose. No visitor can make the server fetch any other
// address, which is what stops SSRF (someone using our server to reach a
// machine it should not touch). Every request, redirect and picture download
// is checked against these host lists.
//
//   hosts       where the feed and the articles live
//   imageHosts  where that publisher's pictures live
//   desk        "cyber" or "tech"; "kenya" publishers are sorted per story
//   moreFeeds   optional extra sections (for publishers whose main feed is
//               not all tech, we read only their tech sections)
//   api         optional WordPress JSON address, tried before the RSS feed
//
// The rule for who is on this list: a publisher must be about cybersecurity
// or technology. General news sites are not, even when they sometimes
// publish a tech story (Capital FM, Kenyans.co.ke and Business Daily were
// removed for this; ITWeb Africa because it almost never covers Kenya).
// ---------------------------------------------------------------------------

export type Publisher = {
  id: string;
  name: string;
  desk: "cyber" | "tech" | "kenya";
  feed: string;
  moreFeeds?: string[]; // extra sections of the same publisher, same hosts
  api?: string;
  hosts: string[];
  imageHosts: string[];
};

export const publishers: Publisher[] = [
  {
    id: "dark-reading",
    name: "Dark Reading",
    desk: "cyber",
    feed: "https://www.darkreading.com/rss.xml",
    hosts: ["www.darkreading.com", "darkreading.com"],
    imageHosts: ["www.darkreading.com", "darkreading.com", "eu-images.contentstack.com", "images.contentstack.io"],
  },
  {
    id: "hacker-news",
    name: "The Hacker News",
    desk: "cyber",
    feed: "https://feeds.feedburner.com/TheHackersNews",
    hosts: ["feeds.feedburner.com", "thehackernews.com", "www.thehackernews.com"],
    imageHosts: [
      "blogger.googleusercontent.com",
      "thehackernews.com",
      "www.thehackernews.com",
      "1.bp.blogspot.com",
      "2.bp.blogspot.com",
      "3.bp.blogspot.com",
      "4.bp.blogspot.com",
    ],
  },
  {
    id: "bleeping-computer",
    name: "BleepingComputer",
    desk: "cyber",
    feed: "https://www.bleepingcomputer.com/feed/",
    hosts: ["www.bleepingcomputer.com", "bleepingcomputer.com"],
    imageHosts: ["www.bleepstatic.com", "bleepstatic.com", "www.bleepingcomputer.com"],
  },
  {
    id: "security-week",
    name: "SecurityWeek",
    desk: "cyber",
    feed: "https://www.securityweek.com/feed/",
    hosts: ["www.securityweek.com", "securityweek.com"],
    imageHosts: ["www.securityweek.com", "securityweek.com"],
  },
  {
    id: "krebs",
    name: "Krebs on Security",
    desk: "cyber",
    feed: "https://krebsonsecurity.com/feed/",
    hosts: ["krebsonsecurity.com", "www.krebsonsecurity.com"],
    imageHosts: ["krebsonsecurity.com", "www.krebsonsecurity.com"],
  },
  {
    id: "the-record",
    name: "The Record",
    desk: "cyber",
    feed: "https://therecord.media/feed",
    hosts: ["therecord.media"],
    imageHosts: ["cms.therecord.media"],
  },
  {
    id: "help-net-security",
    name: "Help Net Security",
    desk: "cyber",
    feed: "https://www.helpnetsecurity.com/feed/",
    hosts: ["www.helpnetsecurity.com", "helpnetsecurity.com"],
    imageHosts: ["img.helpnetsecurity.com", "www.helpnetsecurity.com"],
  },
  {
    id: "cyberscoop",
    name: "CyberScoop",
    desk: "cyber",
    feed: "https://cyberscoop.com/feed/",
    hosts: ["cyberscoop.com", "www.cyberscoop.com"],
    imageHosts: ["cyberscoop.com", "www.cyberscoop.com"],
  },
  {
    id: "infosecurity-magazine",
    name: "Infosecurity Magazine",
    desk: "cyber",
    feed: "https://www.infosecurity-magazine.com/rss/news/",
    hosts: ["www.infosecurity-magazine.com", "infosecurity-magazine.com"],
    imageHosts: ["assets.infosecurity-magazine.com"],
  },
  {
    id: "schneier",
    name: "Schneier on Security",
    desk: "cyber",
    feed: "https://www.schneier.com/feed/atom/",
    hosts: ["www.schneier.com", "schneier.com"],
    imageHosts: ["www.schneier.com"],
  },
  {
    id: "cisa",
    name: "CISA",
    desk: "cyber",
    // The alerts feed (~110 KB). The "all advisories" feed is ~6 MB.
    feed: "https://www.cisa.gov/cybersecurity-advisories/alerts.xml",
    hosts: ["www.cisa.gov", "cisa.gov"],
    imageHosts: ["www.cisa.gov"],
  },
  {
    id: "security-affairs",
    name: "Security Affairs",
    desk: "cyber",
    feed: "https://securityaffairs.com/feed",
    hosts: ["securityaffairs.com", "www.securityaffairs.com"],
    imageHosts: ["i0.wp.com", "i1.wp.com", "i2.wp.com", "securityaffairs.com"],
  },
  {
    id: "malwarebytes",
    name: "Malwarebytes Labs",
    desk: "cyber",
    feed: "https://www.malwarebytes.com/blog/feed/index.xml",
    hosts: ["www.malwarebytes.com", "malwarebytes.com"],
    imageHosts: ["www.malwarebytes.com"],
  },
  {
    id: "cso-online",
    name: "CSO Online",
    desk: "cyber",
    feed: "https://www.csoonline.com/feed/",
    hosts: ["www.csoonline.com", "csoonline.com"],
    imageHosts: ["www.csoonline.com"],
  },
  {
    id: "cybersecurity-dive",
    name: "Cybersecurity Dive",
    desk: "cyber",
    feed: "https://www.cybersecuritydive.com/feeds/news/",
    hosts: ["www.cybersecuritydive.com", "cybersecuritydive.com"],
    imageHosts: ["imgproxy.divecdn.com"],
  },
  {
    id: "cyber-express",
    name: "The Cyber Express",
    desk: "cyber",
    feed: "https://thecyberexpress.com/feed/",
    hosts: ["thecyberexpress.com", "www.thecyberexpress.com"],
    imageHosts: ["thecyberexpress.com", "www.thecyberexpress.com"],
  },
  {
    id: "talos",
    name: "Cisco Talos",
    desk: "cyber",
    feed: "https://blog.talosintelligence.com/rss/",
    hosts: ["blog.talosintelligence.com"],
    imageHosts: ["storage.ghost.io", "blog.talosintelligence.com"],
  },
  {
    id: "welivesecurity",
    name: "WeLiveSecurity (ESET)",
    desk: "cyber",
    feed: "https://www.welivesecurity.com/en/rss/feed/",
    hosts: ["www.welivesecurity.com", "welivesecurity.com"],
    imageHosts: ["web-assets.esetstatic.com"],
  },
  {
    id: "wired",
    name: "WIRED",
    desk: "tech",
    // The main feed mixes in films, politics and gift guides; these are its
    // AI, gadgets and security sections only.
    feed: "https://www.wired.com/feed/tag/ai/latest/rss",
    moreFeeds: ["https://www.wired.com/feed/category/gear/latest/rss", "https://www.wired.com/feed/category/security/latest/rss"],
    hosts: ["www.wired.com", "wired.com"],
    imageHosts: ["media.wired.com"],
  },
  {
    id: "engadget",
    name: "Engadget",
    desk: "tech",
    feed: "https://www.engadget.com/rss.xml",
    hosts: ["www.engadget.com", "engadget.com"],
    imageHosts: ["www.engadget.com", "s.yimg.com", "o.aolcdn.com"],
  },
  {
    id: "mit-technology-review",
    name: "MIT Technology Review",
    desk: "tech",
    feed: "https://www.technologyreview.com/feed/",
    hosts: ["www.technologyreview.com", "technologyreview.com"],
    imageHosts: ["wp.technologyreview.com"],
  },
  {
    id: "zdnet",
    name: "ZDNET",
    desk: "tech",
    feed: "https://www.zdnet.com/rss/news/",
    hosts: ["www.zdnet.com", "zdnet.com"],
    imageHosts: ["www.zdnet.com"],
  },
  {
    id: "ars-technica",
    name: "Ars Technica",
    desk: "tech",
    // Technology and gadgets sections (the main feed adds science, space, cars).
    feed: "https://feeds.arstechnica.com/arstechnica/technology-lab",
    moreFeeds: ["https://feeds.arstechnica.com/arstechnica/gadgets"],
    hosts: ["feeds.arstechnica.com", "arstechnica.com", "www.arstechnica.com"],
    imageHosts: ["cdn.arstechnica.net", "arstechnica.com", "www.arstechnica.com"],
  },
  {
    id: "verge",
    name: "The Verge",
    desk: "tech",
    feed: "https://www.theverge.com/rss/tech/index.xml", // tech section only
    hosts: ["www.theverge.com", "theverge.com"],
    imageHosts: ["platform.theverge.com", "www.theverge.com", "theverge.com", "cdn.vox-cdn.com", "duet-cdn.vox-cdn.com"],
  },
  {
    id: "tech-crunch",
    name: "TechCrunch",
    desk: "tech",
    feed: "https://techcrunch.com/feed/",
    hosts: ["techcrunch.com", "www.techcrunch.com"],
    imageHosts: ["techcrunch.com", "www.techcrunch.com"],
  },
  {
    id: "next-web",
    name: "The Next Web",
    desk: "tech",
    feed: "https://thenextweb.com/feed",
    hosts: ["thenextweb.com", "www.thenextweb.com"],
    imageHosts: ["media.thenextweb.com"],
  },
  {
    id: "techradar",
    name: "TechRadar",
    desk: "tech",
    feed: "https://www.techradar.com/feeds.xml",
    hosts: ["www.techradar.com", "techradar.com"],
    imageHosts: ["cdn.mos.cms.futurecdn.net"],
  },
  {
    id: "toms-hardware",
    name: "Tom's Hardware",
    desk: "tech",
    feed: "https://www.tomshardware.com/feeds.xml",
    hosts: ["www.tomshardware.com", "tomshardware.com"],
    imageHosts: ["cdn.mos.cms.futurecdn.net"],
  },
  {
    id: "gizmodo",
    name: "Gizmodo",
    desk: "tech",
    feed: "https://gizmodo.com/tech/feed", // tech section only (the main feed is mostly films and science)
    hosts: ["gizmodo.com", "www.gizmodo.com"],
    imageHosts: ["gizmodo.com"],
  },
  {
    id: "techweez",
    name: "Techweez",
    desk: "kenya",
    api: "https://techweez.com/wp-json/wp/v2/posts",
    feed: "https://techweez.com/feed/",
    hosts: ["techweez.com", "www.techweez.com"],
    imageHosts: ["techweez.com", "www.techweez.com", "i0.wp.com", "i1.wp.com", "i2.wp.com"],
  },
  {
    id: "techtrends",
    name: "TechTrendsKE",
    desk: "kenya",
    api: "https://techtrendske.co.ke/wp-json/wp/v2/posts",
    feed: "https://techtrendske.co.ke/feed/",
    hosts: ["techtrendske.co.ke", "www.techtrendske.co.ke"],
    imageHosts: ["techtrendske.co.ke", "www.techtrendske.co.ke", "i0.wp.com", "i1.wp.com", "i2.wp.com"],
  },
  {
    id: "tech-ish",
    name: "Tech-ish",
    desk: "kenya",
    api: "https://tech-ish.com/wp-json/wp/v2/posts",
    feed: "https://tech-ish.com/feed/",
    hosts: ["tech-ish.com", "www.tech-ish.com"],
    imageHosts: ["tech-ish.com", "www.tech-ish.com", "i0.wp.com", "i1.wp.com", "i2.wp.com"],
  },
  {
    id: "techmoran",
    name: "TechMoran",
    desk: "kenya",
    api: "https://techmoran.com/wp-json/wp/v2/posts",
    feed: "https://techmoran.com/feed/",
    hosts: ["techmoran.com", "www.techmoran.com"],
    imageHosts: ["techmoran.com", "www.techmoran.com"],
  },
  {
    id: "gadgets-africa",
    name: "Gadgets Africa",
    desk: "kenya",
    api: "https://gadgets-africa.com/wp-json/wp/v2/posts",
    feed: "https://gadgets-africa.com/feed/",
    hosts: ["gadgets-africa.com", "www.gadgets-africa.com"],
    imageHosts: ["gadgets-africa.com", "www.gadgets-africa.com"],
  },
  // Pan-African tech publishers. Their stories pass the Kenya filter below
  // only when they are about Kenya AND tech or security.
  {
    id: "techcabal",
    name: "TechCabal",
    desk: "kenya",
    feed: "https://techcabal.com/feed/",
    hosts: ["techcabal.com", "www.techcabal.com"],
    imageHosts: ["c76c7bbc41.mjedge.net", "techcabal.com"],
  },
  {
    id: "cio-africa",
    name: "CIO Africa",
    desk: "kenya",
    feed: "https://cioafrica.co/feed/",
    hosts: ["cioafrica.co", "www.cioafrica.co"],
    imageHosts: ["cioafrica.co", "www.cioafrica.co"],
  },
];

export function findPublisher(id: string): Publisher | undefined {
  return publishers.find((publisher) => publisher.id === id);
}

// Limits for one run of the news job.
export const newsLimits = {
  itemsPerPublisher: 35, // newest stories read from one feed
  feedBytes: 4_000_000, // a feed larger than this, once unpacked, is refused (TechRadar is ~2.2 MB)
  feedTimeoutMs: 25_000, // Tom's Hardware often needs 5-20 seconds
  pageBytes: 400_000, // an article page read for its og:image
  pageTimeoutMs: 6_000,
  imageBytes: 2_500_000,
  imageTimeoutMs: 8_000,
  picturesPerRun: 250, // pictures downloaded per run (fairly shared between publishers)
  // Article pages opened to find a missing picture. Stories without a photo
  // are never shown, so this is set high enough to find most of them.
  pageProbesPerRun: 150,
  keep: { globalPerDesk: 250, kenyaPerDesk: 100 }, // stored stories per desk
};

// ---- Kenya desk: a story must be about Kenya AND about tech or security ----
// (v1's rule, so general Kenyan news never lands on a technology desk)

export const kenyaTerms = [
  "kenya", "kenyan", "nairobi", "mombasa", "kisumu", "nyeri", "safaricom", "m-pesa", "mpesa",
  "ecitizen", "e-citizen", "ke-cirt", "konza", "odpc", "huduma", "ict authority",
];

export const cyberTerms = [
  "cyber", "malware", "ransomware", "phishing", "breach", "vulnerabil", "data protection", "privacy",
  "exploit", "fraud", "scam", "hacking", "hacker", "credential", "patch", "cve-", "infosec",
  "zero-day", "zero day", "encryption", "firewall",
];

export const techTerms = [
  "technology", "tech", "digital", "software", "internet", "broadband", "fibre", "fiber", "telecom",
  "mobile", "smartphone", "phone", "fintech", "payment", "m-pesa", "mpesa", "app", "apps",
  "application", "cloud", "data centre", "data center", "ai", "artificial intelligence", "startup",
  "start-up", "innovation", "device", "robot", "ict", "developer", "programming", "computer",
  "safaricom", "5g", "google", "microsoft", "apple", "android", "samsung", "whatsapp", "chatgpt",
  "openai", "ecommerce", "e-commerce",
  // Added so the topic check can be read from a headline alone.
  "nvidia", "intel$", "amd", "chip$", "chips$", "semiconductor", "gpu", "cpu", "processor", "laptop",
  "macbook", "iphone", "ipad", "ios", "windows", "linux", "browser", "chrome", "email", "gmail",
  "wi-fi", "wifi", "usb", "gadget", "robotaxi", "driverless", "autonomous", "deepfake", "chatbot",
  "llm", "gemini$", "grok", "copilot", "anthropic", "claude$", "algorithm", "quantum", "3d print",
  "meta", "facebook", "instagram", "tiktok", "youtube", "x.com", "telegram", "signal app",
  "password", "database", "hack", "spyware", "surveillance", "outage", "network", "domain",
  "kenic", "airtel", "pesalink", "galaxy", "smartwatch", "pixel", "firefox", "mozilla", "vpn", "browsing", "tablet", "monitor", "technopolis", "coding", "code", "open source", "open-source", "silicon valley",
];

// ---- Global tech desk: the story must be about technology ----
// Big tech publishers also post films, science, politics and gift guides.
// The topic is read from the headline and the publisher's own topic labels
// (never the article text, which mentions "tech" in almost every story).

// Labels too general to count on their own (Ars Technica labels a war story
// "Tech"; MIT Technology Review labels every story "App").
export const looseTopics = ["tech", "tech policy", "app", "news", "summary", "in brief"];

// Shopping posts: never shown on the tech or Kenya desks.
export const shoppingTitle = /\blowest(?: ever)? price\b|\bcheaper than ever\b|\bdropped the price\b|\bprice (?:drop|cut)\b|\bblack friday\b|\bcyber monday\b|\bprime day\b|\bgifts?\b|\bwish list\b|\bdeals\b|\bhalf off\b|\bgiveaway\b|\bon sale\b/i;
export const shoppingTopics = /\bdeals?\b|gift guide|buying guides?|shopping|seasonal sales|how to watch|sponsored|contributed|black friday|cyber monday/i;
