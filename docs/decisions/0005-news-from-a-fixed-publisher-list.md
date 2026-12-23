# 0005. Fetch news only from a fixed list of publishers

- **Status:** Accepted
- **Date:** 2026-11-03 (v2.1)

## Context

The news engine downloads feeds, articles and pictures from other websites.
A server that fetches addresses can be tricked into reaching places it should
not, such as its own internal services (SSRF).

## Decision

- The only publishers the server may contact are listed in code
  ([`server/src/news/sources.ts`](../../server/src/news/sources.ts)). No
  visitor input can add an address.
- Every request, redirect and picture download is checked against that list,
  https only, with private and internal network addresses refused at connect
  time, and time and size limits on every download.
- Pictures are checked by their real file bytes, re-encoded smaller with
  sharp, and served from our own site.

## Consequences

- Adding a publisher is a code change, reviewed like any other.
- Visitors' browsers never contact the publishers' picture servers.
- The Security Lab's domain check is the one place a visitor chooses a host
  the server contacts; it has its own, tighter limits (see the Security model
  in the [README](../../README.md)).
