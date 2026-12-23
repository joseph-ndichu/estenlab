# 0011. Upload articles on the admin page, not in the code

- **Status:** Accepted
- **Date:** 2026-11-21

## Context

Articles were first written as Markdown files inside the repository
(`content/articles/`), with their pictures in the website's files. Every new
article meant a commit, a push and an update, and the owner did not want
articles mixed in with the code.

## Decision

Articles are managed on the admin page, the same way as reports:

- The admin picks the article's `.md` file and its pictures together. The
  page fills in the form from the file's header, matches each picture the
  text names (`lookup.png`) to an uploaded file, warns about missing or unused
  pictures, and shows a preview before publishing.
- The text is stored in the `articles` table (migration 008). Pictures are
  checked by their real bytes, re-encoded to WebP at most 1200 px wide, and
  saved as `server/data/article-images/<random>.webp`, recorded in
  `article_images` ([`server/src/articles/`](../../server/src/articles/)).
- The website reads published articles with its read-only account and turns
  the Markdown into HTML with our own safe converter.

## Consequences

- Publishing an article needs no code change, push or update.
- Articles and their pictures are in the database and the data folder, so
  they are in the nightly backup, not in git.
- Deleting an article, or removing a picture from its text, deletes the
  picture files too. Pictures uploaded but never saved are deleted after a day.
