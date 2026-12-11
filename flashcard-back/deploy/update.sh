#!/usr/bin/env bash
# Запуск на сервере после загрузки нового кода: bash deploy/update.sh
set -euo pipefail
cd "$(dirname "$0")/.."
npm ci
npx prisma generate
npx prisma migrate deploy
npm run build
pm2 startOrReload deploy/ecosystem.config.cjs --update-env
pm2 save
