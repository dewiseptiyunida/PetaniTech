#!/usr/bin/env bash
set -euo pipefail
test -f .env || { echo 'Server .env missing. Configure ~/petanitech/.env first.' >&2; exit 1; }
docker compose config --quiet
docker compose build --pull
docker compose up -d --wait --wait-timeout 180
for attempt in $(seq 1 30); do
  if curl --fail --silent --show-error https://petanitech.senindrai.my.id/health; then
    echo 'Deployment health check passed.'
    exit 0
  fi
  sleep 5
done
echo 'Deployment unhealthy; inspect docker compose logs. Database rollback is not automatic.' >&2
exit 1
