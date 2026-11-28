#!/usr/bin/env bash
set -euo pipefail
umask 077

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
CENIT_ROOT="${CENIT_ROOT:-$ROOT_DIR/../cenit}"
export CENIT_SERVER_URL="${CENIT_SERVER_URL:-http://localhost:3000}"
export CENIT_UI_URL="${CENIT_UI_URL:-http://localhost:3002}"
export CENIT_E2E_OUTPUT_DIR="${CENIT_E2E_OUTPUT_DIR:-$ROOT_DIR/output/playwright}"
mkdir -p "$CENIT_E2E_OUTPUT_DIR"

node --input-type=module -e '
for (const key of ["CENIT_SERVER_URL", "CENIT_UI_URL"]) {
  const url = new URL(process.env[key]);
  if (!["localhost", "127.0.0.1"].includes(url.hostname) || !["http:", "https:"].includes(url.protocol)) {
    throw new Error(`${key} must point to a disposable local environment`);
  }
}
'

if [[ "${CENIT_E2E_AUTOSTART:-1}" == "1" ]]; then
  export COMPOSE_PROJECT_NAME="cenit-ui-journey-$$"
  export CENIT_E2E_SERVER_CONTAINER="$COMPOSE_PROJECT_NAME-server-1"
  IFS=: read -r -a compose_files <<< "${CENIT_COMPOSE_FILES:-${CENIT_COMPOSE_FILE:-$CENIT_ROOT/docker-compose.yml}}"
  compose=(docker compose -p "$COMPOSE_PROJECT_NAME")
  for file in "${compose_files[@]}"; do compose+=(-f "$file"); done

  cleanup_stack() {
    local status=$?
    trap - EXIT
    if (( status )); then
      "${compose[@]}" ps -a > "$CENIT_E2E_OUTPUT_DIR/$COMPOSE_PROJECT_NAME-ps.log" || true
      "${compose[@]}" logs --no-color > "$CENIT_E2E_OUTPUT_DIR/$COMPOSE_PROJECT_NAME-services.log" 2>&1 || true
    fi
    "${compose[@]}" down -v --remove-orphans || status=1
    exit "$status"
  }
  trap cleanup_stack EXIT
  build=--no-build
  if [[ "${CENIT_E2E_BUILD_STACK:-0}" == "1" ]]; then build=--build; fi
  "${compose[@]}" up -d "$build" --wait --wait-timeout 180 mongo_server redis rabbitmq server ui
fi

wait_http() {
  local url="$1"
  for ((i = 0; i < 90; i++)); do
    if curl -fsS --max-time 3 -o /dev/null "$url" 2>/dev/null; then return; fi
    sleep 1
  done
  echo "Timed out waiting for $url" >&2
  return 1
}

wait_http "$CENIT_SERVER_URL/users/sign_in"
wait_http "$CENIT_UI_URL"
if [[ "${CENIT_E2E_API_PRECHECK:-0}" == "1" ]]; then
  precheck="${CENIT_API_INTEGRATION_JOURNEY_SCRIPT:-$CENIT_ROOT/scripts/e2e/cenit_api_integration_journey.sh}"
  "$precheck"
fi

node "$ROOT_DIR/scripts/e2e/cenit_ui_integration_journey_playwright.mjs"
