#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# deploy/admin.sh - create an admin account, or reset its password.
#
#   sudo bash /opt/tessen/deploy/admin.sh
#
# Admin accounts can only be made with the database OWNER account, whose
# password lives in /etc/tessen/owner.env (root only). It is handed to this
# one command through the environment - never written on a command line,
# where other users could see it.
# ---------------------------------------------------------------------------
set -euo pipefail
set -a
# shellcheck disable=SC1091
. /etc/tessen/owner.env
set +a
sudo --preserve-env=OWNER_DATABASE_URL -u tessen -H bash -c "cd /opt/tessen/server && npm run admin:create"
