# 0010. Collect scam samples by email and WhatsApp links, not an upload form

- **Status:** Accepted
- **Date:** 2026-11-13

## Context

We want to turn the Spot the Scam game into a checker that tells a scam from
a genuine message, and need real scam messages to train it. A form on the
site would mean storing what visitors send, which may hold personal details,
and opening a new way to upload content to the server.

## Decision

A floating card on the Games page
([`client/src/games/ScamDrop.tsx`](../../client/src/games/ScamDrop.tsx)) asks
visitors to send scam emails, SMS and WhatsApp messages. It offers plain
links only: an email link with the subject filled in, and a WhatsApp link.
The addresses come from `server/.env` through `/api/contact`; with neither
set, the card is not shown. The card stays until closed, then stays closed in
that browser.

## Consequences

- The site stores nothing new and gains no upload surface.
- Samples arrive in the owner's inbox and WhatsApp, where they must be
  handled with care: remove names, numbers and other personal details before
  using any message to train the checker.
- Collecting samples is manual for now; a proper intake can get its own
  record later.
