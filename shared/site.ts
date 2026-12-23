// ---------------------------------------------------------------------------
// shared/site.ts - the site's identity, wording and page titles.
//
// Read by BOTH the React client (header, footer, Home, Projects, Contact) and
// the server (each page's <title>, description and structured data). This
// was v1's data/site.js. Keep it free of browser-only and Node-only code.
//
// Research categories and reports live in the database (see content/).
// ---------------------------------------------------------------------------

// The simple pictures a project card can show (drawn in pages/ProjectsPage.tsx).
export type ProjectIcon = "route" | "code" | "shield" | "web";

export const site = {
  name: "EstenLab",
  tagline: "Cybersecurity Research Library", // for search engines
  shortTagline: "Research Library", // under the logo (header and footer)
  description: "Independent cybersecurity research and consulting in Kenya.",
  locale: "en_KE",

  // Contact details (email, WhatsApp, GitHub) are NOT kept in the code: they
  // are set in server/.env (CONTACT_*) and sent by /api/contact.

  // Shown on the Contact page under "About EstenLab".
  ourWork:
    "EstenLab is an independent cybersecurity research and consulting firm. Our work spans ransomware-readiness " +
    "studies, APT and supply-chain attack analyses (including SolarWinds), zero-day vulnerability-disclosure " +
    "reports, Security Operations Center design, and digital-forensics investigations, alongside hands-on " +
    "network-security labs with tools like Snort and Security Onion, and technical and academic writing.",

  // Text only. Must not repeat a Research category (v1 rule).
  otherExpertise: [
    "GIS (Geographic Information Systems) uses spatial data, mapping and analysis to reveal location-based patterns and support informed decisions.",
  ],

  // Your projects, shown on the Projects page: deployed sites and apps, or
  // public GitHub repos. Add one entry per project; `url` must be an https
  // address; `icon` is one of the simple icons in pages/ProjectsPage.tsx.
  projects: [
    {
      name: "London Underground Route Planner",
      description:
        "Finds the fastest route between any two London Underground stations, using Dijkstra's algorithm, and shows the journey time.",
      url: "https://github.com/joseph-ndichu/london-underground-route-planner",
      kind: "GitHub",
      icon: "route",
    },
  ] as Array<{ name: string; description: string; url: string; kind: string; icon: ProjectIcon }>,

  // Per-page titles and descriptions.
  pages: {
    home: {
      title: "EstenLab | Cybersecurity News Engine",
      description:
        "EstenLab provides cybersecurity research and consulting in Kenya, covering vulnerability assessment, digital forensics, network security and incident response.",
      type: "WebPage",
    },
    research: {
      title: "EstenLab | Cybersecurity Research Library",
      description:
        "Explore cybersecurity assessments, digital forensics case studies, incident response plans and technical research. Browse by practice area or search the library.",
      type: "CollectionPage",
    },
    news: {
      title: "News Wire | EstenLab",
      description:
        "Follow cybersecurity and technology reporting from Kenya and around the world, with dedicated desks and links to the original publishers.",
      type: "CollectionPage",
    },
    games: {
      title: "EstenLab | Security Games",
      description:
        "Short cybersecurity games: spot the scam message, pick the stronger password and crack a cipher. Free, no account, nothing to install.",
      type: "CollectionPage",
    },
    lab: {
      title: "EstenLab | Security Lab",
      description:
        "Test your own online security in a minute: see what any website can learn about your device, check a password against known leaks, find out if your email address can be forged, and get a plan. Nothing is stored.",
      type: "WebPage",
    },
    projects: {
      title: "EstenLab | Projects",
      description: "Websites, apps and tools built and deployed by EstenLab.",
      type: "CollectionPage",
    },
    articles: {
      title: "EstenLab | Articles",
      description:
        "Quick security tips and longer reads from EstenLab: how to spot scams, protect your accounts and stay safe online.",
      type: "CollectionPage",
    },
    contact: {
      title: "EstenLab | Contact",
      description:
        "Contact EstenLab, an independent cybersecurity research and consulting firm in Kenya, and learn about our work and other areas of expertise.",
      type: "ContactPage",
    },
    admin: {
      title: "EstenLab | Admin",
      description: "EstenLab site administration.",
      type: "WebPage",
    },
    notFound: {
      title: "EstenLab | Page Not Found",
      description: "This page is unavailable. Visit the home page or browse the EstenLab cybersecurity research library.",
      type: "WebPage",
    },
  },
} as const;

export type PageKey = keyof typeof site.pages;

// Pages still being worked on. On the live site they do not exist: not in
// the menu, footer or sitemap, their address shows "page not found", their
// code is never loaded and their server API is off. In development
// (npm run dev) they work as normal, so we can build them.
// To publish one, remove it from this list.
export const draftPages: readonly string[] = ["games", "lab"];

// The main menu. `key` marks the current page (v1's data-nav). Contact has
// its own prominent button in the header, so it is not repeated here.
export const navigation = [
  { key: "home", label: "Home", to: "/" },
  { key: "research", label: "Research", to: "/research" },
  { key: "news", label: "News", to: "/news" },
  { key: "articles", label: "Articles", to: "/articles" },
  { key: "games", label: "Games", to: "/games" },
  { key: "lab", label: "Security Lab", to: "/lab" },
  { key: "projects", label: "Projects", to: "/projects" },
] as const;

// The news tabs, in order. "global" is every non-Kenyan story (cyber and
// tech together); "kenya" is every Kenyan story. (Stories are still stored
// with a cyber or tech desk; the tabs group them by region.)
export const newsDesks = [
  { id: "global", label: "Global Updates" },
  { id: "kenya", label: "Kenyan Updates" },
] as const;

export type DeskId = (typeof newsDesks)[number]["id"];

// News rules shared by the server (what to keep) and the browser (what to show).
export const newsRules = {
  recentDays: 2, // nothing older than 2 days is shown (newest first)
  homeItems: 6, // cards per band on Home
  deskItems: 30, // headlines per desk on the News page (more publishers now)
};

// The research library: documents per page.
export const libraryRules = { pageSize: 20 };

// Admin sign-in key stretching, shared by the admin page and the Worker.
// Stage one runs in the admin's browser: PBKDF2-SHA-256 over the password
// with this pepper and clientIterations rounds; the browser sends only the
// 32-byte result. Stage two runs in the Worker over that key. The pepper is
// not a secret: the per-guess cost comes from the iteration count, so an
// offline attack on a stolen database pays the full price per guess.
export const adminPasswordKeys = {
  pepper: "estenlab-admin-v1",
  clientIterations: 300_000,
  serverIterations: 10_000,
} as const;
