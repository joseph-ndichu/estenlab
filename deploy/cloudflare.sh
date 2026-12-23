#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# deploy/cloudflare.sh - switch the server to run behind Cloudflare's proxy
# (the orange cloud). Run on the server, AFTER saving Cloudflare's Origin
# Certificate as /etc/caddy/origin.pem and its key as /etc/caddy/origin-key.pem
# (see deploy/README.md, "Cloudflare proxy"):
#
#   sudo bash /opt/tessen/deploy/cloudflare.sh estenlab.com
#
# It:
#   1. downloads Cloudflare's published address ranges (cloudflare.com/ips)
#   2. lets ONLY those ranges reach ports 80/443 (firewall), so nobody can go
#      around Cloudflare to the server directly
#   3. installs the Cloudflare front door (Caddyfile.cloudflare): Origin
#      Certificate, and Cloudflare trusted as a proxy so the site sees each
#      visitor's real address
#   4. tells the site there are two proxies in front (TRUST_PROXY=2)
#
# Run it again whenever Cloudflare changes its ranges (rare); it is safe to
# repeat. To undo: see deploy/README.md.
# ---------------------------------------------------------------------------
set -euo pipefail

DOMAIN="${1:-}"
if [[ ! "$DOMAIN" =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$ ]]; then
  echo "Usage: sudo bash cloudflare.sh yourdomain.com" >&2
  exit 1
fi
if [[ $EUID -ne 0 ]]; then
  echo "Please run with sudo." >&2
  exit 1
fi
for file in /etc/caddy/origin.pem /etc/caddy/origin-key.pem; do
  if [[ ! -s "$file" ]]; then
    echo "Missing $file - save Cloudflare's Origin Certificate first (deploy/README.md)." >&2
    exit 1
  fi
done

APP=/opt/tessen
step() { printf '\n==> %s\n' "$1"; }

step "Downloading Cloudflare's address ranges"
V4=$(curl -fsS --max-time 20 https://www.cloudflare.com/ips-v4)
V6=$(curl -fsS --max-time 20 https://www.cloudflare.com/ips-v6)
RANGES=()
while read -r range; do
  [[ -z "$range" ]] && continue
  # Only well-formed address ranges are accepted.
  if [[ "$range" =~ ^[0-9]{1,3}(\.[0-9]{1,3}){3}/[0-9]{1,2}$ || "$range" =~ ^[0-9a-f:]+/[0-9]{1,3}$ ]]; then
    RANGES+=("$range")
  else
    echo "Unexpected entry in Cloudflare's list: $range" >&2
    exit 1
  fi
done < <(printf '%s\n%s\n' "$V4" "$V6")
if (( ${#RANGES[@]} < 10 )); then
  echo "Cloudflare's list looks incomplete (${#RANGES[@]} ranges); nothing was changed." >&2
  exit 1
fi
echo "${#RANGES[@]} ranges"

step "Protecting the certificate key"
chown root:caddy /etc/caddy/origin.pem /etc/caddy/origin-key.pem
chmod 644 /etc/caddy/origin.pem
chmod 640 /etc/caddy/origin-key.pem

step "Installing the Cloudflare front door (Caddy)"
echo "trusted_proxies static ${RANGES[*]}" > /etc/caddy/cloudflare-proxies
install -d -m 0755 /etc/caddy/sites
cp /etc/caddy/Caddyfile /etc/caddy/Caddyfile.before-cloudflare 2>/dev/null || true
sed "s/example\.com/$DOMAIN/g" "$APP/deploy/Caddyfile.cloudflare" > /etc/caddy/Caddyfile
sudo -u caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
chown -R caddy:caddy /var/log/caddy
systemctl reload caddy || systemctl restart caddy

step "Letting only Cloudflare reach the website ports"
# Remove the old "anyone may connect" rules...
ufw --force delete allow 80/tcp >/dev/null 2>&1 || true
ufw --force delete allow 443/tcp >/dev/null 2>&1 || true
ufw --force delete allow 443/udp >/dev/null 2>&1 || true
# ...and any Cloudflare rules from an earlier run, then add today's list.
while ufw status numbered | grep -q 'Cloudflare'; do
  number=$(ufw status numbered | grep 'Cloudflare' | head -1 | sed -E 's/^\[ *([0-9]+)\].*/\1/')
  ufw --force delete "$number" >/dev/null
done
for range in "${RANGES[@]}"; do
  ufw allow proto tcp from "$range" to any port 80,443 comment 'Cloudflare' >/dev/null
done
ufw allow OpenSSH >/dev/null
ufw --force enable >/dev/null

step "Telling the site about the two proxies (Cloudflare, then Caddy)"
ENV_FILE="$APP/server/.env"
if grep -q '^TRUST_PROXY=' "$ENV_FILE"; then
  sed -i 's/^TRUST_PROXY=.*/TRUST_PROXY=2/' "$ENV_FILE"
else
  echo "TRUST_PROXY=2" >> "$ENV_FILE"
fi
systemctl restart tessen

step "Done"
echo "Now in Cloudflare: SSL/TLS mode 'Full (strict)', and switch both DNS records to Proxied (orange)."
