#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVER_CONTAINER="${CENIT_E2E_SERVER_CONTAINER:-${COMPOSE_PROJECT_NAME:-cenit}-server-1}"

docker exec -i "$SERVER_CONTAINER" bundle exec ruby - contact "${CENIT_E2E_CLEANUP:-1}" \
    E2E_CONTACT_FLOW Contact "John Contact E2E" < "$ROOT_DIR/verify_journey_mongo.rb"
