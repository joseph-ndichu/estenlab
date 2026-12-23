# Changelog

What changed on EstenLab, newest first. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/): each entry is grouped
into **Added**, **Changed**, **Fixed**, **Removed** and **Security**.

Add new work under **Unreleased**. When you put a batch live, rename that
heading to the next version and today's date, and start a fresh
**Unreleased** above it. Big decisions get their own record in
[docs/decisions/](docs/decisions/README.md).

## Unreleased

### Added
- Games page motion with Anime.js (`client/src/games/motion.ts`): level
  tiles pop in, the mascot drops in, the XP bar fills, a right answer
  bounces, a wrong one shakes, a finished round bursts into pixel blocks.
  Off for visitors who choose reduced motion. Loads with the Games page only.
- **Articles** (`/articles`): quick tips and long reads. Small clickable
  cards with a "Quick tip" or "Long read" badge, and a clean reading page.
  Added to the menu and footer.
- Articles are managed on the admin page, like reports: choose the `.md` file
  and its pictures together; the page fills in the form, matches each
  picture by file name, shows a preview and publishes. Stored in the
  database and `server/data/article-images/`, never in the code
  ([ADR 0011](docs/decisions/0011-articles-uploaded-on-the-admin-page.md)).
- Projects: the first card, London Underground Route Planner, with a simple
  icon. The whole card opens its GitHub repo.
- Games: a floating card asking visitors to send real scam emails, SMS and
  WhatsApp messages to help train a scam checker. It stays until closed with
  its X, then stays closed in that browser. Plain email and WhatsApp links
  only: no form, nothing stored ([ADR 0010](docs/decisions/0010-scam-samples-by-email-and-whatsapp.md)).
- A Christmas shower (snow, stars and gifts) with a seasonal security tip,
  once a day per browser from 1 December to 6 January. Never on `/admin`;
  visitors who ask for reduced motion get the card only.
- This changelog and the decision records in `docs/decisions/`.

### Changed
- Home: new headline, "Know your risks before someone else finds them...".
- Menu and footer: News now comes before Articles.
- News has two tabs: Global Updates (cyber and tech from around the world
  together) and Kenyan Updates (was three: Cybersecurity, Technology and
  Kenya Cyber & Tech). Old `?desk=cyber` and `?desk=tech` links open Global
  Updates. Home's Kenya band is now "Kenyan Updates".
- Games and Security Lab are taken off the live site while we rework them
  (`draftPages` in `shared/site.ts`): not in the menu, footer or sitemap,
  their address shows "page not found", and the Lab's API is off. They still
  work in development (`npm run dev`). Remove a page from `draftPages` to
  publish it again.
- News is strictly cybersecurity and technology:
  - Technology desk: a story must be about tech in its headline or the
    publisher's topic labels. Films, science, politics, sport and shopping
    posts (Black Friday, deals, gifts, price drops) are dropped.
  - Kenya desk: the tech or security topic must be in the headline or topic
    labels, not only somewhere in the article text.
  - WIRED, Ars Technica, The Verge and Gizmodo are read from their tech
    sections only (their main feeds mix in films and politics).
- News publishers: TechMoran and Gadgets Africa added (Kenyan tech).
  Capital FM, Kenyans.co.ke and Business Daily removed (general news), and
  ITWeb Africa (almost never about Kenya). Stories from a removed publisher
  are deleted on the next news run.
- The phone menu is compact: as wide as its words, no empty space.
- News shows only stories from the last 2 days, newest first (was 3 weeks).
- 12 more news publishers (38 in all): Security Affairs, Malwarebytes Labs,
  CSO Online, Cybersecurity Dive, The Cyber Express, Cisco Talos,
  WeLiveSecurity, The Next Web, TechRadar, Tom's Hardware, Gizmodo and
  ITWeb Africa. ZDNET's moved feed fixed; The Register removed (it now
  blocks our news robot).
- Research documents show as small cards, and the whole card opens the
  report. News cards open from anywhere on the card; titles are no longer
  underlined like links.
- On phones and tablets, a report's abstract now comes first, above the PDF
  reader.
- The site is now called **EstenLab** everywhere visitors, publishers and
  admins see it. Internal names (database, accounts, service, folders,
  browser storage keys) keep `tessen` on purpose ([ADR 0009](docs/decisions/0009-rename-visible-names-only.md)).
- Research category counts and report lists update straight after an admin
  publishes, edits or removes a report, without reloading.
- Wording: dropped the phrase "plain language" across the site.

### Fixed
- TechRadar and Tom's Hardware news never loaded: feeds now download
  compressed (the unpacked size is still capped, so a "zip bomb" is cut
  off).
- Genuine PDF reports were sometimes refused as "containing scripts": the
  upload check now reads the PDF's structure and skips compressed data.

### Performance
- News pictures re-encoded on the server (at most 800 px wide, WebP), so a
  1.3 MB original becomes about 60 KB. Older pictures convert automatically.
- Site photos come in small, medium and full sizes
  (`npm run assets:optimise`).
- Cloudflare proxy kit for the live server ([ADR 0008](docs/decisions/0008-cloudflare-in-front-of-the-server.md)).

### Deployment
- Caddy log permissions fixed; DNS and IPv6 set-up documented.

### Security
- `/admin` is no longer named in robots.txt; a noindex header keeps it out
  of search engines. Steps to lock it with Cloudflare Access are in
  deploy/README.md.
- Admin sign-in ends after 30 minutes without activity (and after 8 hours
  in all). The sign-in page says why.

## v2.5 (2026-11-11)

### Added
- Go-live kit in `deploy/`: one setup script for a fresh Ubuntu 24.04 server
  (Node 22, PostgreSQL, Caddy with automatic HTTPS, firewall, automatic
  security updates), a locked-down service, nightly backups, an update
  script that lints and typechecks before going live, and a step-by-step
  guide.

### Security
- Admin passwords hashed with scrypt at the strength the OWASP Password
  Storage Cheat Sheet recommends; at most two checks at once.
- The database owner password lives in a root-only file on the server and
  is never held by the running site.
- Security linting (ESLint with eslint-plugin-security) on the server and
  the website; every finding reviewed.

## v2.4 (2026-11-11)

### Added
- **Games** (`/games`): a small blocky game world with levels, XP, ranks,
  a daily streak and stars. Scores stay in the visitor's browser
  ([ADR 0006](docs/decisions/0006-visitor-data-stays-in-the-browser.md)).
- **Security Lab** (`/lab`): what websites can see about your device, a
  leaked-password check ([ADR 0007](docs/decisions/0007-password-check-by-k-anonymity.md)),
  and an email and website check-up. Stores nothing.
- Search across the whole research library.

### Changed
- Redesign: wider layouts, real photos on cards, news desks as card grids,
  compact footer and phone menu, consistent fonts.

### Removed
- The Articles section. Old addresses redirect to Home.

### Fixed
- Drafts and their PDFs hidden from the public site; admins can edit drafts.
- Safer start-up and news locking; a race when two reports share a name.

### Security
- Stricter PDF upload check.
- Fuller private-address check for outgoing requests (IPv6 forms, 6to4,
  Teredo).

## v2.3 (2026-11-04)

### Added
- Page-by-page browsing (pager) on category pages.

### Removed
- The sample reports and their PDFs; the library holds only real reports.
- Unused filter indexes in the database.

## v2.2 (2026-11-04)

### Added
- **Admin page** (`/admin`): sign in, drop a PDF, check the details that
  fill themselves in, and publish ([ADR 0004](docs/decisions/0004-pdfs-read-in-the-admin-browser.md)).
- Contact and Projects pages; artwork for each research category.
- The `content/` folder: categories and reports kept as files and loaded
  with `npm run db:seed`.

## v2.1 (2026-11-03)

### Changed
- Rebuilt as a full web application: React website, Express API and a
  PostgreSQL database, in one repository with `client/`, `server/` and
  `shared/` ([ADR 0002](docs/decisions/0002-react-express-postgresql.md)).

### Added
- The news engine: a scheduled job that collects stories from a fixed list
  of publishers ([ADR 0005](docs/decisions/0005-news-from-a-fixed-publisher-list.md)).
- Separate database accounts with the least rights each part needs
  ([ADR 0003](docs/decisions/0003-least-privilege-database-accounts.md)).

## v1.0 (2026-10-29)

- The first public version: a research library site served by a Cloudflare
  Worker, with the PDF reader.
