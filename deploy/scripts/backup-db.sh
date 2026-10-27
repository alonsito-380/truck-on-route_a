#!/usr/bin/env bash
# Daily logical backup outside the DB provider (deployment.md §4, layer B).
# mysqldump (truck_positions schema only) → gzip → age → rclone to R2 → heartbeat.
# Run by systemd/backup-db.timer; config in /opt/recoleccion/backup.env.
set -euo pipefail

ENV_FILE="${BACKUP_ENV_FILE:-/opt/recoleccion/backup.env}"
# shellcheck source=/dev/null
source "$ENV_FILE"

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
workdir="$(mktemp -d)"
file="$workdir/${DB_NAME}-${stamp}.sql.gz.age"
cnf="$workdir/my.cnf"
trap 'rm -rf "$workdir"' EXIT

fail() {
  echo "backup-db: $1" >&2
  if [[ -n "${ALERT_EMAIL:-}" && -n "${SMTP_URL:-}" ]]; then
    printf 'Subject: [recoleccion] Falló el respaldo de la BD\n\n%s (%s)\n' "$1" "$stamp" |
      curl -sS --ssl-reqd --url "$SMTP_URL" --mail-rcpt "$ALERT_EMAIL" --upload-file - || true
  fi
  exit 1
}
trap 'fail "falló en la línea $LINENO"' ERR

# Credentials in a temporary file so they never show up in ps.
umask 077
cat >"$cnf" <<CNF
[client]
host=$DB_HOST
port=$DB_PORT
user=$BACKUP_DB_USER
password=$BACKUP_DB_PASSWORD
ssl-ca=$DB_SSL_CA
ssl-mode=VERIFY_IDENTITY
CNF

dump_opts=(--defaults-extra-file="$cnf" --single-transaction --routines --triggers
  --set-gtid-purged=OFF --no-tablespaces)

{
  # Everything except the position rows (operational data, kept 30 days; R25).
  mysqldump "${dump_opts[@]}" --ignore-table="$DB_NAME.truck_positions" "$DB_NAME"
  # truck_positions: schema only.
  mysqldump "${dump_opts[@]}" --no-data "$DB_NAME" truck_positions
} | gzip -9 | age -r "$AGE_RECIPIENT" >"$file"

# The bucket deletes objects after 35 days with a lifecycle rule.
rclone copyto "$file" "$RCLONE_REMOTE/$(basename "$file")"

echo "backup-db: subido $(basename "$file") ($(du -h "$file" | cut -f1))"
[[ -n "${HEARTBEAT_URL:-}" ]] && curl -fsS --retry 3 "$HEARTBEAT_URL" >/dev/null
exit 0
