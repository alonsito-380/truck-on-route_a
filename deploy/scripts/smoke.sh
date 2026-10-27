#!/usr/bin/env bash
# Post-deploy smoke test (deployment.md §7).
#
# Usage: smoke.sh <api-base-url> [panel-base-url]
#   e.g. smoke.sh https://api.staging.example.mx https://panel.staging.example.mx
# Environment:
#   SMOKE_EMAIL / SMOKE_PASSWORD     technical account of the environment (required)
#   SMOKE_GPS_DEVICE / SMOKE_GPS_KEY test GPS device; set them ONLY on staging
set -uo pipefail

api="${1:?Uso: smoke.sh <api-base-url> [panel-base-url]}"
api="${api%/}"
panel="${2:-}"
panel="${panel%/}"
: "${SMOKE_EMAIL:?Define SMOKE_EMAIL}"
: "${SMOKE_PASSWORD:?Define SMOKE_PASSWORD}"

failures=0
check() {
  local name="$1" expected="$2" actual="$3"
  if [[ "$actual" == "$expected" ]]; then
    echo "  ok    $name"
  else
    echo "  FALLA $name (esperado $expected, obtenido ${actual:-sin respuesta})"
    failures=$((failures + 1))
  fi
}
status() { curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$@"; }
json_escape() { sed -e 's/\\/\\\\/g' -e 's/"/\\"/g' <<<"$1"; }

echo "Smoke test de $api"

# 1. Health.
check "GET /healthz" 200 "$(status "$api/healthz")"

# 2. Login with the technical account.
login_body=$(printf '{"email":"%s","password":"%s","client":"mobile","deviceLabel":"smoke"}' \
  "$(json_escape "$SMOKE_EMAIL")" "$(json_escape "$SMOKE_PASSWORD")")
check "POST /auth/login" 200 "$(status -X POST -H 'Content-Type: application/json' \
  --data "$login_body" "$api/api/v1/auth/login")"

# 3. GPS ingest, only where a test device is configured (staging).
if [[ -n "${SMOKE_GPS_DEVICE:-}" && -n "${SMOKE_GPS_KEY:-}" ]]; then
  now="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  check "POST /gps/positions" 202 "$(status -X POST -H 'Content-Type: application/json' \
    -H "X-Device-Id: $SMOKE_GPS_DEVICE" -H "X-Device-Key: $SMOKE_GPS_KEY" \
    --data "{\"lat\":19.4326,\"lng\":-99.1332,\"recordedAt\":\"$now\"}" \
    "$api/api/v1/gps/positions")"
else
  echo "  --    POST /gps/positions (omitido: sin dispositivo de prueba)"
fi

# 4. Socket.IO: the Engine.IO handshake must answer and offer the websocket upgrade over TLS.
handshake="$(curl -s --max-time 10 "$api/socket.io/?EIO=4&transport=polling")"
if [[ "$api" == https://* && "$handshake" == *'"upgrades":["websocket"]'* ]]; then
  check "Socket.IO (wss)" ok ok
else
  check "Socket.IO (wss)" ok "${handshake:0:80}"
fi

# 5. Panel with HSTS.
if [[ -n "$panel" ]]; then
  headers="$(curl -s -D - -o /dev/null --max-time 10 "$panel/")"
  check "GET panel" 200 "$(awk 'NR==1 {print $2}' <<<"$headers")"
  if grep -qi '^strict-transport-security:' <<<"$headers"; then
    check "panel con HSTS" ok ok
  else
    check "panel con HSTS" ok "sin cabecera"
  fi
fi

if ((failures > 0)); then
  echo "Smoke test: $failures comprobación(es) fallaron."
  exit 1
fi
echo "Smoke test: todo bien."
