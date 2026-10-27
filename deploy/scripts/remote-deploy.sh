#!/usr/bin/env bash
# Runs on the VM, called over SSH by .github/workflows/deploy.yml (deployment.md §2).
# Usage: remote-deploy.sh <ghcr-owner> <image-tag>
# Reads the GHCR token from stdin so it never appears in the process list.
set -euo pipefail

owner="$1"
tag="$2"
cd /opt/recoleccion

docker login ghcr.io -u "$owner" --password-stdin >/dev/null

# Keep the previous tag for a manual rollback (RUNBOOK.md).
[[ -f .env ]] && cp .env .env.previous
printf 'GHCR_OWNER=%s\nIMAGE_TAG=%s\n' "$owner" "$tag" >.env

compose=(docker compose -f docker-compose.prod.yml)
"${compose[@]}" pull
# Migrations are expand/contract, so the previous image keeps working until up -d.
"${compose[@]}" run --rm --no-deps backend npm run db:migrate
"${compose[@]}" up -d --remove-orphans
docker image prune -f >/dev/null
echo "Desplegado $tag"
