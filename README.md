# EstenLab

**New here? Start with the simple guide: [GUIDE.md](GUIDE.md).**

Cybersecurity research library and news engine: Home, Research, News,
Games, Security Lab, Projects and Contact, in v1's design, on a production stack:

| Part | Tools |
|---|---|
| Website | React 19 + TypeScript, built by Vite. v1's own stylesheets (unchanged) + `styles/v2.css` for v2's changes + Tailwind for new pieces |
| API | Node.js + Express 5 (REST), TypeScript, Zod validation |
| Database | PostgreSQL (research library and stored news) |
| News engine | Scheduled job inside the server: fast-xml-parser + Zod, stored in PostgreSQL |
| PDF reader | pdf.js, served from our own site |

```
client/   the website (pages, cards, PDF reader, news mix, games, Security Lab)
server/   API, news engine, SEO, database scripts and SQL
shared/   site wording + SEO rules used by both
content/  the research library: one file per report (see content/README.md)
docs/     decision records: why the big choices were made (docs/decisions/)
```

**What changed and why:** [CHANGELOG.md](CHANGELOG.md) lists every release;
[docs/decisions/](docs/decisions/README.md) explains the big decisions (one
short record each).

## Run it on your PC

Needs **Node.js 22.12+** and **PostgreSQL 16+** (running).

```bash
npm run install:all          # install both halves (from this folder)
cd server
npm run db:setup             # asks for your PostgreSQL 'postgres' password once
npm run db:seed              # loads the library from content/ (10 categories, plus any reports in content/reports/)
npm run content:check        # checks photos, PDFs and settings agree
npm run news:once            # fills the news now (optional; the server also does it)
cd ..
npm run dev                  # website http://localhost:5173  (API on :8080)
```

`db:setup` creates the database `tessen_v2` and four accounts with strong
random passwords, and writes them into `server/.env` (never commit that file).

**Put it live on your own domain:** follow [deploy/README.md](deploy/README.md) (one setup script for a fresh Ubuntu server: HTTPS, firewall, backups, locked-down service).

**Production-style on your PC:** `npm run build`, then `NODE_ENV=production npm start`
from the root serves everything on http://localhost:8080.

## Everyday tasks

| Task | How |
|---|---|
| Add, change or remove a report | **Admin page `/admin`**: sign in, drop the PDF; the details fill themselves in; check them and publish. Uploaded PDFs are kept in `server/data/documents/` |
| Create an admin, or reset a password | `npm run admin:create` in `server/` (asks for a username and password) |
| Reports kept as files (optional) | `content/reports/<slug>.json` + `npm run db:seed` (see `content/README.md`). `db:seed` never touches reports uploaded on `/admin` |
| Add, change or remove an article | **Admin page `/admin`**, "Add an article": choose the `.md` file and its pictures together; check the preview; publish. In the text, name each picture by its file name: `![What it shows](lookup.png "Caption")`. Pictures are kept in `server/data/article-images/` |
| Add a scam message, password pair or cipher phrase | `client/src/games/scamData.ts`, `passwordData.ts`, `cipherData.ts` |
| Add a game | Write its component in `client/src/games/`, add it to `games` in `GamesPage.tsx` (and remove a "coming soon" tile) and to `GameId` in `progress.ts` |
| Change a Security Lab test | `client/src/lab/`: device read-out in `readout.ts`, password rules in `password.ts`, habit questions in `habitPlan.ts`. The email and website rules are in `server/src/lab/analysis.ts` |
| Add a project link | `projects` in `shared/site.ts` (https addresses only) |
| Change wording, contacts, Home cards | `shared/site.ts` |
| Change the database structure | Add the next numbered file, e.g. `server/sql/migrations/006_<name>.sql`, run `npm run db:migrate`. Never edit a migration that already ran |
| Add a news source | `server/src/news/sources.ts` (the only addresses the server may fetch). Currently 38 publishers |
| Check everything | `npm run lint`, `npm run typecheck` and `npm test` from the root (lint includes security rules) |
| Check dependencies for known problems | `npm run audit` (do this regularly) |

Database tests run too when `TEST_DATABASE_URL` is set to the `DATABASE_URL` in `server/.env`.

## Security model

- **Least privilege:** the website's database account can only read. The news job's account can only write news rows. The admin page's account can only manage reports and sign-ins. The owner account is used only by setup/migrate/seed/admin:create.
- **Articles:** the Markdown text is turned into HTML by our own converter, which escapes everything and allows only a few plain tags, https links and our own article pictures; raw HTML in a file is shown as text. Uploaded pictures must really be JPEG, PNG or WebP (checked by their bytes), and are re-encoded to WebP (at most 1200 px wide), which removes hidden data such as GPS location.
- **Admin page:** passwords stored as scrypt hashes; 5 wrong passwords lock the account for 15 minutes (plus a per-visitor limit); sessions in an HttpOnly, SameSite=Strict cookie (Secure on https), ending after 30 minutes without activity or 8 hours in all; every change must come from our own site; uploads must be real PDFs without scripts or embedded files; every action is written to an audit log. PDFs are read in the admin's browser, never parsed by the server.
- **Every input is validated** with Zod on the server; all SQL is parameterised; search wildcards are escaped.
- **Rate limits:** 120 API requests/min per visitor, 60 searches/min, 60 news requests/min.
- **Strict headers:** Content-Security-Policy (scripts only from our site, no inline/eval), no framing, nosniff, CORS limited to our own front end, read-only API (GET only).
- **Safe errors:** visitors get short messages; details go only to the JSON logs. Search words are never logged.
- **News engine (SSRF-safe):** hard-coded publisher allowlist; https only; every redirect re-checked; private/internal network addresses refused at connect time; time and size limits on every download; feed text stripped to plain text; pictures checked by their real file bytes and served from our own site.
- **Nothing personal is collected:** the Games keep scores, XP and the daily streak in the visitor's own browser. They are never sent to the server, so there are no visitor accounts and nothing to leak.
- **Security Lab (`/lab`):** stores nothing and uses no database. The device read-out runs in the visitor's browser. A password never leaves the browser: it is hashed there and only the first 5 characters of the hash are sent (`/api/lab/pwned`), which the server forwards to one fixed host, `api.pwnedpasswords.com`. The domain check (`/api/lab/domain`) is the one place a visitor chooses a host the server contacts, so it is tightly limited: public domain names only (no IP addresses or private names), DNS records plus one https request for the front page's headers on port 443, private addresses refused at connect time, one same-domain redirect, 12 checks a minute per visitor, results remembered for 5 minutes. Lab inputs travel in the query string, which is never logged.
- **Secrets** live only in `server/.env` (git-ignored). Keep it readable by you alone: `chmod 600 server/.env`.
- **Behind a proxy or CDN:** set `TRUST_PROXY` to the number of proxies, or every visitor shares one rate limit (the server warns at start-up).
- **Search engines:** the site sends `noindex` until you set `PUBLIC_INDEXING=on` (v1's rule).
