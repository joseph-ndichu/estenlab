# Cloudflare Pages Deployment

This folder is the setup guide. Keep the Pages project root at the repository root, not at this folder: Pages expects `functions/`, `wrangler.jsonc`, and the Vite output under `client/` at the repository root.

The deployment runs the React site as static assets, the whole API (library, articles, news, contact, Security Lab, and the admin page) as Pages Functions backed by D1, and keeps uploaded PDFs and article pictures in R2. The Express/PostgreSQL service in `server/` is the VPS version and is not deployed by Pages.

## Pages Build Settings

Connect the Git repository that contains this project to Cloudflare Pages and set:

- Root directory: repository root
- Build command: `npm ci --prefix client && npm run build --prefix client`
- Node version: `22.12.0` or newer

Set the Pages project slug to match `name` in the root `wrangler.jsonc` (currently `estenlab`).

The root `wrangler.jsonc` is the Pages configuration source of truth; it sets the output directory to `client/dist` and configures D1. Pages configuration fields from this file become read-only in the dashboard. The root `functions/_middleware.ts` passes dynamic requests to the existing Worker handler. Cloudflare Pages provides the `ASSETS` binding used by that handler. `client/public/_routes.json` keeps hashed JS/CSS, images, PDF.js assets, the favicon, and the theme script on the static-asset path so they do not invoke a Function. `client/public/_headers` preserves the existing security headers for those static responses.

The ZIP also includes a prebuilt `client/dist`. Create a Pages project with the slug `estenlab-pages`, extract the ZIP, complete the D1 steps below, then deploy from the extracted repository root. Wrangler bundles the root `functions/` directory with the static output:

```bash
npx wrangler login
npx wrangler pages deploy client/dist
```

If your Pages project uses a different production branch or project name, set those in the Cloudflare project and keep the root `wrangler.jsonc` `name` in sync. For Git-based deployments, use the build command above instead of the prebuilt output.

## Create And Seed D1

Create the D1 database from the `worker/` directory:

```bash
cd worker
npm install
npx wrangler login
npx wrangler d1 create estenlab
```

Copy the returned database ID into the three `d1_databases` entries in the repository-root `wrangler.jsonc` (top-level, `env.preview`, and `env.production`) and into `worker/wrangler.jsonc`. Keep all four IDs identical: Pages uses the repository-root config, while the existing GitHub Actions news refresh uses the Worker config. Do not deploy while any file still contains `REPLACE_WITH_YOUR_D1_DATABASE_ID`.

Apply the schema (including the admin tables) and load the file-based research library from the `worker/` directory:

```bash
npm run db:migrate
npm run content:load
```

## Create The Media Bucket And The First Admin

The admin page stores uploaded PDFs and article pictures in R2:

```bash
npx wrangler r2 bucket create estenlab-media
```

(The bucket is already wired as the `MEDIA` binding in `wrangler.jsonc`.) Then create your admin account from the `worker/` directory; it writes to the remote D1 database:

```bash
npm run admin:create
```

Enter a username and a password of at least 12 characters. The password is never stored: the admin page stretches it in the browser (PBKDF2, 300,000 rounds) and the Worker checks the result (10,000 rounds with a per-user salt), so an attacker with a stolen database still pays the full cost per guess. Run the same command with `-- --local` to create the account for local preview. To reset a password later, run it again with the same username.

The admin page works like the VPS version: sign in at `/admin`, drop a PDF, the details fill themselves in, check them and publish. Reports can be drafts first, edited and removed later. Articles take a Markdown file plus its pictures; the browser re-encodes pictures (upright, at most 1200 px, metadata such as GPS location dropped) because the Workers runtime has no image tools. Every admin action is written to the audit log in D1.

Free-plan differences to know: the deep PDF active-content scan also runs in your browser before upload (the Worker only checks size, a real `%PDF` header and the `%%EOF` trailer, and never parses a PDF); sign-in lockout is 5 failures for 15 minutes in the database, plus a best-effort per-address limit in the Worker's memory.

## Pages Variables

The root Wrangler file is the configuration source of truth, so edit its `vars` blocks rather than the corresponding dashboard fields:

- Replace `env.production.vars.SITE_URL` (`https://your-project.pages.dev`) with the production canonical HTTPS origin.
- Keep `PUBLIC_INDEXING` set to `off` in both preview and production until the database is seeded and the production URL is correct. Change only `env.production.vars.PUBLIC_INDEXING` to `on` when ready for search indexing.
- Fill `CONTACT_EMAIL`, `CONTACT_WHATSAPP`, `CONTACT_GITHUB`, and `CONTACT_FIVERR` in the top-level `vars` block only if those values should be public.

Contact values are public site content, not secrets. Store `CLOUDFLARE_API_TOKEN` only as a GitHub Actions secret; never put it in Wrangler `vars` or source files.

## News Refresh

The existing `.github/workflows/news.yml` refreshes D1 every 20 minutes. Add these repository secrets in GitHub:

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

The workflow still reads the database ID from `worker/wrangler.jsonc`, which is why it must match the Pages config. News refresh runs in GitHub Actions because the Worker Free CPU budget is not suitable for fetching all publishers during a visitor request.

## Verify After Deployment

- `/api/health` should return `{"ok":true}`.
- `/api/health/ready` should report `{"ok":true,"database":"up"}` after migrations.
- `/api/categories` should show the 10 seeded categories. `/api/reports` fills as you publish reports on `/admin`. `/api/news` fills after the first news refresh.
- `/admin` shows the sign-in form after you create the first admin account.
- `/robots.txt` and `/sitemap.xml` use `SITE_URL` and `PUBLIC_INDEXING`.

`Games` and `Security Lab` remain hidden because they are listed in `draftPages` in `shared/site.ts`. The Pages adapter preserves that existing behavior. The Cloudflare Worker version also differs from the VPS version in its news-image handling and the Security Lab website check; see `worker/README.md`.

Pages static assets are served without invoking Functions. Requests that need the API, dynamic SEO, PDF draft checks, redirects, robots, or sitemap still invoke a Pages Function and count against the Workers Free usage quota. See [Pages Functions routing](https://developers.cloudflare.com/pages/functions/routing/) and [Pages Functions pricing](https://developers.cloudflare.com/pages/functions/pricing/).
