#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# deploy/update.sh - put the latest version from GitHub live.
#
#   sudo bash /opt/tessen/deploy/update.sh
#
# Takes a backup first, then: pull, install, check, update the database
# structure, build, restart. If any step before the build fails, it stops
# and the site keeps running the previous version.
# ---------------------------------------------------------------------------
set -euo pipefail

APP=/opt/tessen
as_tessen() { sudo -u tessen -H bash -c "cd '$APP' && $1"; }

echo "==> Backing up first"
bash "$APP/deploy/backup.sh"

echo "==> Getting the latest code"
as_tessen "git pull --ff-only"

echo "==> Installing packages"
as_tessen "npm ci --prefix server && npm ci --prefix client"

echo "==> Checking the code (lint with security rules, then types)"
as_tessen "npm run lint && npm run typecheck"

echo "==> Updating the database structure"
# Needs the database OWNER account, kept in a root-only file; it is handed to
# this one command through the environment, never on a command line.
(
  set -a
  . /etc/tessen/owner.env
  set +a
  sudo --preserve-env=OWNER_DATABASE_URL -u tessen -H bash -c "cd '$APP/server' && npm run db:migrate"
)

# The build replaces the website's files, so the restart follows at once
# (the running server still points at the old files until it restarts).
echo "==> Building and restarting"
as_tessen "npm run build"
systemctl restart tessen
sleep 3
systemctl --no-pager --lines=5 status tessen
echo "Done. Check the site in your browser."
