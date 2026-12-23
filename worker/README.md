# EstenLab on Cloudflare Workers (free)

This folder runs the whole site on your existing Cloudflare account, with no
server to rent:

| Part | Runs on |
|---|---|
| The website (React) | Workers static assets |
| API: library, articles, news, contact, Security Lab | One Worker (`src/index.ts`) |
| Database | D1 (free) |
| News refresh, every 20 minutes | GitHub Actions (free) |

You need Node 22.12 or newer and a GitHub repo containing this project.

## 1. Create the database

```bash
cd worker
npm install
npx wrangler login
npx wrangler d1 create estenlab
```

Copy the `database_id` it prints into `wrangler.jsonc`, replacing
`REPLACE_WITH_YOUR_DATABASE_ID`. Then create the tables:

```bash
npm run db:migrate
```

## 2. Fill in your details

In `wrangler.jsonc`, under `vars`, set `SITE_URL` (for example
`https://company.cyberlibrary.workers.dev`) and your `CONTACT_*` values.
Leave `PUBLIC_INDEXING` as `off` until you are ready for Google to list the site.

## 3. Build the website and deploy

```bash
npm install --prefix ../client
npm run build --prefix ../client
npm run deploy
```

**This replaces the old site on the Worker named `company` straight away.** To
try the new site first, change `"name"` in `wrangler.jsonc` to `"company-v2"`,
deploy, check `company-v2.cyberlibrary.workers.dev`, then change the name back
to `company` and deploy again.

## 4. News (GitHub Actions)

1. Cloudflare dashboard > **My Profile > API Tokens > Create Token > Custom
   token**. Permission: **Account > D1 > Edit**. Create it and copy the token.
2. On GitHub: repo > **Settings > Secrets and variables > Actions > New
   repository secret**. Add `CLOUDFLARE_API_TOKEN` (the token) and
   `CLOUDFLARE_ACCOUNT_ID` (shown on the right of the Workers & Pages overview).
3. Repo > **Actions > News refresh > Run workflow**. After a minute the News
   page fills. From then on it runs by itself every 20 minutes.

GitHub can start a scheduled run a few minutes late, and switches schedules off
on public repos with no activity for 60 days (re-enable under Actions).

## 5. Reports

Reports are loaded from files, as described in `content/README.md`:

1. Put each PDF in `client/public/documents/`.
2. Add `content/reports/<slug>.json` for it.
3. Rebuild the client, then:

```bash
npm install --prefix ../server --ignore-scripts
npm run content:load
npm run deploy
```

## 6. Articles

The `/admin` page (uploads) is **not part of this deployment yet**. Until it is,
add an article with SQL (status `final` makes it visible):

```bash
npx wrangler d1 execute estenlab --remote --command "insert into articles
 (slug, title, summary, body, published_on, status, type, tags) values
 ('my-first-tip', 'My first tip', 'One line summary', 'Body in **Markdown**.',
  '2026-12-15', 'final', 'tip', '[\"phishing\"]')"
```

`type` is `tip` or `long`; `tags` is a JSON list.

## What differs from the VPS version

- No `/admin` page (see above).
- News pictures are fetched from the publisher and cached by Cloudflare,
  not resized and stored by us.
- The Security Lab website check cannot read the TLS version or certificate
  expiry from a Worker; those two lines are left out of the grade.
- The Games and Security Lab pages stay hidden while `draftPages` in
  `shared/site.ts` lists them, exactly as before.
- Free plan limits to know: 100,000 Worker requests a day, D1 100,000 row
  writes and 5 million row reads a day.

## Local testing

```bash
npm run db:migrate:local
npm run dev
```
