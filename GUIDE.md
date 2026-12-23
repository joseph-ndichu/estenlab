# EstenLab: the simple guide

Everything you need, in one place. For more detail, see the links at the end.

## 1. What is EstenLab?

A cybersecurity website. It has:

- **Research:** reports you upload as PDFs
- **Articles:** quick security tips and longer reads
- **News:** stories collected by itself from trusted news sites
- **Games:** short games that teach safe habits
- **Security Lab:** free tests of your own online safety
- **Projects** and **Contact** pages

## 2. How it is built

Three parts work together:

- **The website:** the pages people see (`client/`)
- **The server:** sends the pages and data, and collects the news (`server/`)
- **The database:** stores the reports and news

On the live site, visitors go through **Cloudflare** first. It makes the site
faster and protects the server.

## 3. Run it on your computer

You need Node.js and PostgreSQL installed and running. Then, in the project
folder:

```bash
npm run install:all
```

```bash
npm run dev
```

Open http://localhost:5173 in your browser.

(First time only: in the `server` folder, run `npm run db:setup` and then
`npm run db:seed`.)

## 4. Put a change live

1. Save your change with git (commit).
2. Send it to GitHub:
   ```bash
   git push origin main
   ```
3. On the server, run:
   ```bash
   sudo bash /opt/tessen/deploy/update.sh
   ```

## 5. Everyday jobs

| I want to... | Do this |
|---|---|
| Add a report | Go to `/admin` on the site, sign in, drop in the PDF, check the details, publish |
| Make an admin or reset a password | On the server: `sudo bash /opt/tessen/deploy/admin.sh` |
| Add an article | Go to `/admin`, "Add an article": pick the `.md` file and its pictures together, check the preview, press Publish |
| Add a scam message to the game | Edit `client/src/games/scamData.ts` |
| Change site wording or contacts | Edit `shared/site.ts` |
| Add a news site | Edit `server/src/news/sources.ts` |
| See what the site is doing | On the server: `sudo journalctl -u tessen -f` |
| Restart the site | On the server: `sudo systemctl restart tessen` |
| Make a backup now | On the server: `sudo bash /opt/tessen/deploy/backup.sh` |
| Check nothing is broken | `npm run lint`, then `npm run typecheck`, then `npm test` |

## 6. How it stays safe

- **Visitors' data stays with them.** Game scores and Lab results are kept in
  the visitor's own browser. We store nothing about them.
- **Passwords are never sent.** The password test sends only a tiny scrambled
  piece, so no one can know the password.
- **The server only talks to trusted news sites.** It cannot be tricked into
  visiting other addresses.
- **Each part has only the access it needs.** The public website can read the
  database but never change it.
- **Uploads are checked.** A PDF with hidden scripts is refused.
- **Admin sign-in is protected.** Too many wrong passwords lock the account
  for a while, and you are signed out after 30 minutes of doing nothing.
- **Secrets stay private.** Passwords and keys live in `server/.env`, which is
  never put on GitHub.

## 7. Backups

The server saves a backup every night and keeps two weeks of them. Copy them
to your own computer now and then, because a backup on the same server is not
fully safe.

## 8. Want more detail?

- [README.md](README.md): the full technical overview
- [deploy/README.md](deploy/README.md): setting up and fixing the live server
- [content/README.md](content/README.md): reports kept as files
- [CHANGELOG.md](CHANGELOG.md): what changed, and when
- [docs/decisions/](docs/decisions/README.md): why we made the big choices
