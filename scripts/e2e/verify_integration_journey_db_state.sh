#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVER_CONTAINER="${CENIT_E2E_SERVER_CONTAINER:-${COMPOSE_PROJECT_NAME:-cenit}-server-1}"
: "${CENIT_E2E_TIMESTAMP:?Use the timestamp emitted by the journey wrapper}"
RUN_SUFFIX="${CENIT_E2E_TIMESTAMP: -6}"

docker exec -i "$SERVER_CONTAINER" bundle exec ruby - integration "${CENIT_E2E_CLEANUP:-1}" \
    "${CENIT_E2E_JOURNEY_NAMESPACE:-E2E_INTEGRATION}" \
    "${CENIT_E2E_JOURNEY_DATATYPE_NAME:-Lead}_$RUN_SUFFIX" \
    "${CENIT_E2E_JOURNEY_RECORD_NAME:-John Lead E2E} $RUN_SUFFIX" \
    "${CENIT_E2E_JOURNEY_TEMPLATE_NAME:-Lead_to_CRM}_$RUN_SUFFIX" \
    "${CENIT_E2E_JOURNEY_FLOW_NAME:-Export_Leads}_$RUN_SUFFIX" < "$ROOT_DIR/verify_journey_mongo.rb"
