#!/usr/bin/env bash
set -euo pipefail

# Restore a selected dump into an isolated verification database.
# Set DUMP_FILE and RESTORE_DATABASE_URL before running this script.
: "${DUMP_FILE:?Set DUMP_FILE to a .dump backup file}"
: "${RESTORE_DATABASE_URL:?Set RESTORE_DATABASE_URL to an isolated database}"

test -f "${DUMP_FILE}"
existing_tables="$(psql "${RESTORE_DATABASE_URL}" -v ON_ERROR_STOP=1 -Atc "SELECT count(*) FROM pg_catalog.pg_tables WHERE schemaname NOT IN ('pg_catalog', 'information_schema')")"
if [[ "${existing_tables}" != 0 ]]; then
  echo "The restore drill requires an empty database." >&2
  exit 1
fi
pg_restore --single-transaction --exit-on-error --no-owner --no-acl --dbname="${RESTORE_DATABASE_URL}" "${DUMP_FILE}"
psql "${RESTORE_DATABASE_URL}" -v ON_ERROR_STOP=1 -c 'SELECT COUNT(*) AS users FROM users; SELECT COUNT(*) AS sales FROM sales; SELECT COUNT(*) AS stock_movements FROM stock_movements;'
echo "Restore drill completed successfully"
