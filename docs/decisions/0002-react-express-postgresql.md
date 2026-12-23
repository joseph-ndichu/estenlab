# 0002. Build the site as React, Express and PostgreSQL

- **Status:** Accepted
- **Date:** 2026-11-03 (v2.1)

## Context

Version 1 was a set of static pages and scripts served by a Cloudflare Worker,
with the reports kept as files. The site needed more than that: a research
library that admins can add to from a web page, search across every report,
and a news engine that collects and stores stories on a schedule.

## Decision

Rebuild as one repository in three parts, all in TypeScript:

- `client/`: the website, in React, built by Vite
- `server/`: an Express API that also serves the built website, with Zod
  checking every input, and the scheduled news job
- `shared/`: wording and SEO rules both halves use

PostgreSQL stores the library, news and admin accounts. Changes to its
structure are numbered migration files in `server/sql/migrations/`, never
edited once they have run.

## Consequences

- One language end to end, with types shared between website and API.
- A real server and database to run, back up and update (see
  [`deploy/`](../../deploy/README.md)), instead of a hosted Worker.
- Version 1's look was kept: its stylesheets carried over unchanged, with v2's
  changes in `client/src/styles/v2.css`.
