#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# deploy/backup.sh - a daily copy of everything that cannot be rebuilt:
#   * the database (reports, categories, admins, news)
#   * server/data (uploaded report PDFs and news pictures)
#
# Runs every night at 02:30 (setup-server.sh adds it to root's crontab).
# Copies are kept in /var/backups/tessen for 14 days. They are only safe
# once they ALSO live somewhere else: copy them off this server regularly
# (see deploy/README.md, "Backups").
# ---------------------------------------------------------------------------
set -euo pipefail

DEST=/var/backups/tessen
STAMP=$(date +%Y-%m-%d_%H%M)
umask 077
mkdir -p "$DEST"

# The database, in PostgreSQL's compressed format (restore with pg_restore).
sudo -u postgres pg_dump --format=custom tessen_v2 > "$DEST/db_$STAMP.dump"

# Uploaded PDFs and news pictures.
tar -czf "$DEST/data_$STAMP.tar.gz" -C /opt/tessen/server data

# Keep two weeks.
find "$DEST" -type f -mtime +14 -delete

echo "Backup written: $DEST (db_$STAMP.dump, data_$STAMP.tar.gz)"
