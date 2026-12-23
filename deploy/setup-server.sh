#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# deploy/setup-server.sh - turn a fresh Ubuntu 24.04 server into the live
# EstenLab site. Run ONCE, as root (or with sudo), on the new server:
#
#   sudo bash setup-server.sh yourdomain.com git@github.com:joseph-ndichu/cyberlab.git
#
# Before running it: point your domain's DNS (A records for @ and www) at
# this server's IP address, so the HTTPS certificate can be issued.
#
# What it does, in order:
#   1. updates the system; installs Node 22, PostgreSQL, Caddy, git, a firewall
#      and automatic security updates
#   2. creates the unprivileged "tessen" user the site runs as
#   3. gives that user a read-only GitHub "deploy key" (you add it on GitHub
#      when asked) and downloads the code into /opt/tessen
#   4. creates the database and its four least-privilege accounts, loads the
#      library, and writes the production settings
#   5. moves the database OWNER password out of the website's settings into a
#      root-only file (/etc/tessen/owner.env): the running site never holds it
#   6. builds the site, starts it as a locked-down service, puts Caddy (HTTPS)
#      in front, and schedules a nightly backup
#   7. asks you to create your admin account
#
# Search engines stay switched off (PUBLIC_INDEXING=off) until you are ready;
# see deploy/README.md, "Launch".
# ---------------------------------------------------------------------------
set -euo pipefail

DOMAIN="${1:-}"
REPO="${2:-}"
if [[ -z "$DOMAIN" || -z "$REPO" ]]; then
  echo "Usage: sudo bash setup-server.sh yourdomain.com git@github.com:OWNER/REPO.git" >&2
  exit 1
fi
if [[ ! "$DOMAIN" =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$ ]]; then
  echo "\"$DOMAIN\" does not look like a domain name (lower case, e.g. tessen.com)." >&2
  exit 1
fi
if [[ $EUID -ne 0 ]]; then
  echo "Please run with sudo." >&2
  exit 1
fi

APP=/opt/tessen
HOME_DIR=/var/lib/tessen
step() { printf '\n==> %s\n' "$1"; }
as_tessen() { sudo -u tessen -H bash -c "$1"; }

# ---- 1. System packages ----------------------------------------------------------
step "Updating the system and installing the tools"
export DEBIAN_FRONTEND=noninteractive
apt-get update -q
apt-get upgrade -yq
apt-get install -yq ca-certificates curl gnupg git ufw unattended-upgrades postgresql debian-keyring debian-archive-keyring apt-transport-https

install -d -m 0755 /etc/apt/keyrings
# Node.js 22 (LTS) from NodeSource's signed package repository.
if [[ ! -f /etc/apt/sources.list.d/nodesource.list ]]; then
  curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg
  echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main" > /etc/apt/sources.list.d/nodesource.list
fi
# Caddy from its official signed package repository.
if [[ ! -f /etc/apt/sources.list.d/caddy-stable.list ]]; then
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/gpg.key | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -fsSL https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt > /etc/apt/sources.list.d/caddy-stable.list
fi
apt-get update -q
apt-get install -yq nodejs caddy
node --version

step "Turning on automatic security updates and the firewall"
dpkg-reconfigure -f noninteractive unattended-upgrades
ufw allow OpenSSH
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw --force enable

# ---- 2. The site's own user ------------------------------------------------------
step "Creating the 'tessen' user"
if ! id tessen >/dev/null 2>&1; then
  useradd --system --home-dir "$HOME_DIR" --create-home --shell /usr/sbin/nologin tessen
fi

# ---- 3. The code -----------------------------------------------------------------
step "Downloading the code"
if [[ ! -d "$APP/.git" ]]; then
  if [[ "$REPO" == git@* ]]; then
    # A read-only key that can only download this one repository.
    if [[ ! -f "$HOME_DIR/.ssh/id_ed25519" ]]; then
      as_tessen "mkdir -p ~/.ssh && chmod 700 ~/.ssh && ssh-keygen -q -t ed25519 -N '' -C 'tessen-server' -f ~/.ssh/id_ed25519"
    fi
    as_tessen "ssh-keyscan -t ed25519 github.com >> ~/.ssh/known_hosts 2>/dev/null"
    echo
    echo "Add this key on GitHub: your repository > Settings > Deploy keys > Add deploy key"
    echo "(title: tessen-server; leave 'Allow write access' UNticked):"
    echo
    cat "$HOME_DIR/.ssh/id_ed25519.pub"
    echo
    read -r -p "Press Enter once the key is added on GitHub... " _
  fi
  install -d -o tessen -g tessen -m 0755 "$APP"
  as_tessen "git clone '$REPO' '$APP'"
fi
as_tessen "cd '$APP' && git config core.fileMode false"

step "Installing packages and building (a few minutes)"
as_tessen "cd '$APP' && npm ci --prefix server && npm ci --prefix client"
install -d -o tessen -g tessen -m 0750 "$APP/server/data"

# ---- 4. Database and settings ----------------------------------------------------
step "Creating the database and its accounts"
# A one-time random password for PostgreSQL's 'postgres' account, used only by
# the setup below and then removed again (afterwards the account can only be
# used from this server by root: sudo -u postgres psql).
PG_TEMP=$(openssl rand -hex 24)
sudo -u postgres psql -q -c "ALTER ROLE postgres PASSWORD '$PG_TEMP'"
export POSTGRES_ADMIN_URL="postgres://postgres:$PG_TEMP@127.0.0.1:5432/postgres"
sudo --preserve-env=POSTGRES_ADMIN_URL -u tessen -H bash -c "cd '$APP/server' && npm run db:setup"
unset POSTGRES_ADMIN_URL
sudo -u postgres psql -q -c "ALTER ROLE postgres PASSWORD NULL"
as_tessen "cd '$APP/server' && npm run db:seed"

step "Writing the production settings"
ENV_FILE="$APP/server/.env"
set_env() {
  if grep -q "^$1=" "$ENV_FILE"; then
    sed -i "s|^$1=.*|$1=$2|" "$ENV_FILE"
  else
    echo "$1=$2" >> "$ENV_FILE"
  fi
}
set_env NODE_ENV production
set_env HOST 127.0.0.1
set_env PORT 8080
set_env SITE_URL "https://$DOMAIN"
set_env ALLOWED_ORIGINS "https://$DOMAIN"
set_env TRUST_PROXY 1
set_env PUBLIC_INDEXING off
set_env NEWS_SCHEDULER on

# ---- 5. Keep the owner password away from the website ----------------------------
step "Moving the database owner password to a root-only file"
install -d -m 0700 /etc/tessen
grep '^OWNER_DATABASE_URL=' "$ENV_FILE" > /etc/tessen/owner.env
chmod 600 /etc/tessen/owner.env
sed -i '/^OWNER_DATABASE_URL=/d' "$ENV_FILE"
# The site may read its settings but never change them.
chown root:tessen "$ENV_FILE"
chmod 640 "$ENV_FILE"

# ---- 6. Build, run, HTTPS, backups ------------------------------------------------
step "Building the site"
as_tessen "cd '$APP' && npm run build"

step "Starting the site as a service"
install -m 0644 "$APP/deploy/tessen.service" /etc/systemd/system/tessen.service
systemctl daemon-reload
systemctl enable --now tessen

step "Putting Caddy (HTTPS) in front"
install -d -o caddy -g caddy /var/log/caddy
install -d -m 0755 /etc/caddy/sites
sed "s/example\.com/$DOMAIN/g" "$APP/deploy/Caddyfile" > /etc/caddy/Caddyfile
# Checked as the caddy user: checking as root would create the log file
# owned by root, and Caddy (running as caddy) could then not write to it.
sudo -u caddy caddy validate --config /etc/caddy/Caddyfile --adapter caddyfile
chown -R caddy:caddy /var/log/caddy
systemctl reload caddy || systemctl restart caddy

step "Scheduling the nightly backup (02:30)"
echo "30 2 * * * root bash $APP/deploy/backup.sh >> /var/log/tessen-backup.log 2>&1" > /etc/cron.d/tessen-backup
chmod 644 /etc/cron.d/tessen-backup

# ---- 7. Your admin account -------------------------------------------------------
step "Create your admin account (for /admin)"
bash "$APP/deploy/admin.sh"

step "Done"
echo "Your site: https://$DOMAIN  (the certificate can take a minute on first visit)"
echo "Admin:     https://$DOMAIN/admin"
echo "Next: add your contact details and launch - see $APP/deploy/README.md"
