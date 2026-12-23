# 0003. A separate database account for each part, with the least rights it needs

- **Status:** Accepted
- **Date:** 2026-11-03 (v2.1)

## Context

The website, the news job and the admin page all use the same database, but
need very different rights. If they shared one account, a flaw in the public
website could be used to change or delete anything.

## Decision

Four accounts, set up by `npm run db:setup` and granted in
[`server/sql/grants.sql`](../../server/sql/grants.sql):

| Account | Used by | Can |
|---|---|---|
| `tessen_v2_app` | the public website and API | read only, and cannot see admin data |
| `tessen_v2_news` | the news job | read and write news rows only |
| `tessen_v2_admin` | the admin page | sign admins in; manage reports |
| `tessen_v2_owner` | setup, migrate, seed, admin:create | own the tables |

On the live server the owner password sits in a root-only file and is never
held by the running site.

## Consequences

- A bug in the public site cannot write to the database.
- Every new table or column needs a matching grant, or the part that uses it
  fails. Update `grants.sql` with each migration.
