#!/usr/bin/env bash
# Обновление бэкенда на сервере: bash /var/www/flashcard-api/current/deploy/update.sh
# Код собирает GitHub Actions (.github/workflows/backend.yml); здесь только скачиваем архив,
# применяем миграции и перезапускаем. Структура:
#   /var/www/flashcard-api/.env      — секреты, только на сервере
#   /var/www/flashcard-api/current/  — работающая версия (prev/ — предыдущая, для отката)
set -euo pipefail
APP=/var/www/flashcard-api
URL=https://github.com/umarovali/FlashCard/releases/download/backend-latest/backend.tgz
cd "$APP"

curl -fL --retry 5 --retry-delay 5 -o /tmp/flashcard-backend.tgz "$URL"
rm -rf next && mkdir next
tar -xzf /tmp/flashcard-backend.tgz -C next && rm /tmp/flashcard-backend.tgz
ln -sf ../.env next/.env

(cd next && ./node_modules/.bin/prisma migrate deploy)

rm -rf prev
if [ -d current ]; then mv current prev; fi
mv next current
pm2 startOrReload current/deploy/ecosystem.config.cjs --update-env
pm2 save
