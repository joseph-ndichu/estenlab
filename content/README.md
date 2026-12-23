# Library content

The research library is built from these files. To change the library, change
the files, then run (in `server/`):

```bash
npm run content:check   # finds mistakes before anything changes
npm run db:seed         # makes the database match these files exactly
```

## Add a report

Most reports are uploaded on the admin page (`/admin`). To keep one as a file
instead:

1. Put the PDF in `client/public/documents/` (e.g. `my-report.pdf`).
2. Create `reports/<slug>.json` (e.g. `cloud-misconfiguration-review.json`):

```json
{
  "slug": "cloud-misconfiguration-review",
  "title": "Cloud Misconfiguration Review",
  "published": "2026-03-01",
  "category": "network-security",
  "type": "Technical Report",
  "pdf": "cloud-misconfiguration-review.pdf"
}
```

All fields:

| Field | Meaning |
|---|---|
| `slug` | The web address: `/reports/<slug>`. Lowercase words joined by hyphens; must match the file name |
| `title`, `subtitle`, `abstract` | Shown on the report page and in the library list |
| `published` | `YYYY-MM-DD` |
| `category` | A `slug` from `categories.json` |
| `type` | e.g. `Technical Report`, `Case Study`, `Playbook` |
| `keywords`, `tools` | Lists of short words; both are searchable |
| `pdf` | The PDF's file name, or `null` while it is not ready |
| `status` | `final`, or `draft` (hidden from the website until it is `final`) |
| `contents` | Table of contents: `"2.1 Scope"` (found in the PDF's bookmarks) or `{ "title": "Annex", "page": 14 }` (fixed page) |

## Remove a report

Delete its `.json` file (and the PDF), then run `npm run db:seed`.

## Categories

`categories.json` lists the practice areas in the order they appear on the
site, each with its photograph (in `client/public/assets/practice/`).
Every category is shown; an empty one says "No reports yet".
