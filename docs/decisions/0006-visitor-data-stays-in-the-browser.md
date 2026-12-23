# 0006. Keep visitors' game scores and Lab results in their own browser

- **Status:** Accepted
- **Date:** 2026-11-11 (v2.4)

## Context

The Games keep scores, XP and a daily streak, and the Security Lab shows
results about the visitor's device, passwords and habits. Storing these on
the server would need visitor accounts, and would create personal data that
could leak.

## Decision

- Game progress is kept in the visitor's own browser storage
  ([`client/src/games/progress.ts`](../../client/src/games/progress.ts)) and
  never sent to the server.
- The Security Lab stores nothing and uses no database. The device read-out
  runs in the browser.
- No visitor accounts.

## Consequences

- Nothing personal to protect, leak or delete on the server.
- Progress does not follow a visitor to another device or browser, and is
  lost if they clear their browser data. The pages work without storage
  (private mode): scores are simply not remembered.
