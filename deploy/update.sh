#!/usr/bin/env bash
set -euo pipefail
test -f .env || { echo 'Server .env missing. Configure ~/petanitech/.env first.' >&2; exit 1; }
docker compose config --quiet
docker compose build --pull
docker compose up -d --wait --wait-timeout 180
health_url=https://petanitech.senindrai.my.id/health
for attempt in $(seq 1 30); do
  if curl --fail --silent --show-error "$health_url"; then
    echo 'Deployment health check passed.'
    exit 0
  else
    curl_status=$?
    if [[ "$curl_status" -eq 60 ]]; then
      echo "HTTPS certificate verification failed for $health_url. Check the certificate configured for the PetaniTech domain. For Nginx with Certbot, see deploy/README.md." >&2
      exit "$curl_status"
    fi
  fi
  sleep 5
done
echo 'Deployment unhealthy; inspect docker compose logs. Database rollback is not automatic.' >&2
exit 1
