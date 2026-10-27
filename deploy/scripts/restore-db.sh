#!/usr/bin/env bash
# Restores a backup made by backup-db.sh (deployment.md §4). Used in the quarterly drill on
# staging and, if needed, in production after stopping the backend.
#
# Usage: restore-db.sh <object-name|latest> <age-identity-file> <target-database>
# The target user comes from MYSQL_RESTORE_USER / MYSQL_RESTORE_PASSWORD (migrator account).
set -euo pipefail

if [[ $# -ne 3 ]]; then
  echo "Uso: $0 <objeto|latest> <llave-age> <base-de-datos-destino>" >&2
  exit 2
fi
object="$1"
identity="$2"
target_db="$3"

ENV_FILE="${BACKUP_ENV_FILE:-/opt/recoleccion/backup.env}"
# shellcheck source=/dev/null
source "$ENV_FILE"
: "${MYSQL_RESTORE_USER:?Define MYSQL_RESTORE_USER}"
: "${MYSQL_RESTORE_PASSWORD:?Define MYSQL_RESTORE_PASSWORD}"

workdir="$(mktemp -d)"
trap 'rm -rf "$workdir"' EXIT
umask 077

if [[ "$object" == "latest" ]]; then
  object="$(rclone lsf "$RCLONE_REMOTE" --include '*.sql.gz.age' | sort | tail -n 1)"
  [[ -n "$object" ]] || { echo "No hay respaldos en $RCLONE_REMOTE" >&2; exit 1; }
fi
echo "Restaurando $object en la base $target_db en $DB_HOST"
read -r -p "Escribe el nombre de la base destino para confirmar: " confirm
[[ "$confirm" == "$target_db" ]] || { echo "Cancelado." >&2; exit 1; }

rclone copyto "$RCLONE_REMOTE/$object" "$workdir/backup.age"

cat >"$workdir/my.cnf" <<CNF
[client]
host=$DB_HOST
port=$DB_PORT
user=$MYSQL_RESTORE_USER
password=$MYSQL_RESTORE_PASSWORD
ssl-ca=$DB_SSL_CA
ssl-mode=VERIFY_IDENTITY
CNF

mysql --defaults-extra-file="$workdir/my.cnf" \
  -e "CREATE DATABASE IF NOT EXISTS \`$target_db\` CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci"
age -d -i "$identity" "$workdir/backup.age" | gunzip |
  mysql --defaults-extra-file="$workdir/my.cnf" "$target_db"

echo "Listo. Corre deploy/scripts/smoke.sh contra el entorno y anota el simulacro en RUNBOOK.md."
