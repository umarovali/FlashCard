#!/usr/bin/env bash
# Запуск на своём компьютере (Git Bash): bash deploy/upload.sh user@81.177.136.68
# Отправляет код на сервер в /var/www/flashcard-back — без node_modules, dist и .env
set -euo pipefail
TARGET="${1:?Укажите user@host}"
DIR=/var/www/flashcard-back
cd "$(dirname "$0")/.."
tar -czf /tmp/flashcard-back.tgz --exclude=node_modules --exclude=dist --exclude=.env \
  --exclude=.git --exclude='aziz the best student' --exclude=.agents --exclude=.claude --exclude=.windsurf .
scp /tmp/flashcard-back.tgz "$TARGET:/tmp/"
ssh "$TARGET" "mkdir -p $DIR && tar -xzf /tmp/flashcard-back.tgz -C $DIR && rm /tmp/flashcard-back.tgz && cd $DIR && bash deploy/update.sh"
