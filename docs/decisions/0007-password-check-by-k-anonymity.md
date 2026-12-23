# 0007. Check leaked passwords without sending them (k-anonymity)

- **Status:** Accepted
- **Date:** 2026-11-11 (v2.4)

## Context

The Security Lab's Password X-ray tells visitors whether a password has
appeared in known data leaks. A security site must never ask people to send
it a password.

## Decision

Use Have I Been Pwned's range service, which works by k-anonymity:

1. The browser hashes the password (SHA-1) and sends only the first 5
   characters of the hash to `/api/lab/pwned`.
2. The server forwards those 5 characters to one fixed host,
   `api.pwnedpasswords.com`, and returns the list of hash endings that share
   them (hundreds of leaked passwords share every prefix).
3. The browser looks for its own hash in that list.

See [`server/src/lab/routes.ts`](../../server/src/lab/routes.ts).

## Consequences

- The password and its full hash never leave the visitor's browser; the
  server cannot tell which password was checked.
- The check depends on Have I Been Pwned being available.
- The page still tells visitors to test a made-up password like theirs,
  never a real one.
