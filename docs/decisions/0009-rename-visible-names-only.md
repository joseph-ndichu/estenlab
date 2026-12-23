# 0009. Rename to EstenLab where people see it; keep internal names

- **Status:** Accepted
- **Date:** 2026-11-12

## Context

The site was renamed from Tessen to EstenLab. The old name was also in the
database and account names, the server folders and service, and the keys
browsers use to remember each visitor's theme, scores and news history.

## Decision

Change every name visitors, publishers and admins see: page titles, the brand,
wording, admin messages, the default report author (migration 006) and the
news robot's user agent. Keep internal names as they are: the `tessen_v2`
database and accounts, `/opt/tessen`, the `tessen` service and user, and
browser storage keys such as `tessen.games.v1`.

## Consequences

- No risky changes to the live database or server, and visitors keep their
  theme, scores and news history.
- The code and server still say `tessen` in places. That is intended, not
  leftover work.
