#!/usr/bin/env bash
# Обновление бэкенда на сервере: bash /var/www/flashcard/flashcard-back/deploy/update.sh
# Берёт свежий код из GitHub, применяет миграции, собирает и перезапускает без простоя.
set -euo pipefail
cd "$(dirname "$0")/.."
git pull --ff-only
npm ci
npx prisma generate
npx prisma migrate deploy
npm run build
pm2 startOrReload deploy/ecosystem.config.cjs --update-env
pm2 save
