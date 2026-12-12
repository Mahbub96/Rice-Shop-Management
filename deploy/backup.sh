#!/usr/bin/env bash
set -euo pipefail

# Nightly PostgreSQL backup with 14-day local retention (NFR-8).
# Configure BACKUP_DIR, PGDATABASE, and optional RCLONE_REMOTE in /etc/amin-traders/backup.env.

BACKUP_DIR="${BACKUP_DIR:-/var/backups/amin-traders}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
OUT="${BACKUP_DIR}/amin_${STAMP}.dump"

mkdir -p "${BACKUP_DIR}"
pg_dump -Fc --no-owner --no-acl -f "${OUT}"

find "${BACKUP_DIR}" -type f -name 'amin_*.dump' -mtime +"${RETENTION_DAYS}" -delete

if [[ -n "${RCLONE_REMOTE:-}" ]]; then
  rclone copy "${OUT}" "${RCLONE_REMOTE}"
fi
