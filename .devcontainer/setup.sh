#!/usr/bin/env bash
set -euo pipefail
export DEMO_PASSWORD=$(openssl rand -hex 6)
npm ci
for _ in $(seq 30); do npm run -s db:migrate && break || sleep 2; done
npm run -s db:seed
npm run build
printf 'Accounts: buyer@example.com, broker@example.com, admin@example.com\nPassword for all three: %s\nOpen the site from the Ports tab, port 3000.\n' "$DEMO_PASSWORD" > DEMO_LOGIN.txt
