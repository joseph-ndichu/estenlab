# 0008. Put Cloudflare in front of the server

- **Status:** Accepted
- **Date:** 2026-11-11

## Context

The site runs on one server in one place. Visitors far from it waited longer
for every page and picture, and the server was open to the whole internet on
ports 80 and 443.

## Decision

Proxy the site through Cloudflare (the orange cloud):

- SSL mode **Full (strict)**, with a Cloudflare Origin Certificate on the
  server, so traffic is encrypted and checked on both legs.
- The firewall lets only Cloudflare's addresses reach ports 80 and 443
  ([`deploy/cloudflare.sh`](../../deploy/cloudflare.sh)).
- The server trusts the proxies in front of it (`TRUST_PROXY`), so rate
  limits still apply per visitor, not to Cloudflare as a whole.
- News pictures are cached at Cloudflare's edge.

Steps and how to undo them: [`deploy/README.md`](../../deploy/README.md).

## Consequences

- Pages and pictures load much faster for distant visitors, and the server's
  address is no longer reachable directly.
- Cloudflare sees the site's traffic, and the site depends on it.
- `cloudflare.sh` must be re-run now and then, in case Cloudflare's address
  list changes.
