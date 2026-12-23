# Decision records

One short note per big decision: what we decided, why, and what it costs.
These are Architecture Decision Records (ADRs), a common way developers keep
the "why" of a project next to its code.

**The rules**

- One decision per file, numbered in order: `NNNN-short-title.md`.
- Copy [`template.md`](template.md) to start a new one.
- Once a record is **Accepted**, do not rewrite its decision. If the decision
  changes, write a new record that **supersedes** it, and mark the old one
  **Superseded by NNNN**. The history of why is the point.
- Keep each record to a page. Link to the code instead of copying it.

Records 0002 to 0009 were written on 2026-11-13, after the decisions were
made. Their reasons come from the code, its comments and the commit history.

## Index

| No. | Decision | Status | Date |
|---|---|---|---|
| [0001](0001-record-decisions.md) | Record big decisions as ADRs | Accepted | 2026-11-13 |
| [0002](0002-react-express-postgresql.md) | Build the site as React, Express and PostgreSQL | Accepted | 2026-11-03 |
| [0003](0003-least-privilege-database-accounts.md) | A separate database account for each part, with the least rights it needs | Accepted | 2026-11-03 |
| [0004](0004-pdfs-read-in-the-admin-browser.md) | Read uploaded PDFs in the admin's browser; the server only checks them | Accepted | 2026-11-04 |
| [0005](0005-news-from-a-fixed-publisher-list.md) | Fetch news only from a fixed list of publishers | Accepted | 2026-11-03 |
| [0006](0006-visitor-data-stays-in-the-browser.md) | Keep visitors' game scores and Lab results in their own browser | Accepted | 2026-11-11 |
| [0007](0007-password-check-by-k-anonymity.md) | Check leaked passwords without sending them (k-anonymity) | Accepted | 2026-11-11 |
| [0008](0008-cloudflare-in-front-of-the-server.md) | Put Cloudflare in front of the server | Accepted | 2026-11-11 |
| [0009](0009-rename-visible-names-only.md) | Rename to EstenLab where people see it; keep internal names | Accepted | 2026-11-12 |
| [0010](0010-scam-samples-by-email-and-whatsapp.md) | Collect scam samples by email and WhatsApp links, not an upload form | Accepted | 2026-11-13 |
| [0011](0011-articles-uploaded-on-the-admin-page.md) | Upload articles on the admin page, not in the code | Accepted | 2026-11-21 |
