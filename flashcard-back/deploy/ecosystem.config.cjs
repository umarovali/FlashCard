// pm2 startOrReload /var/www/flashcard-api/current/deploy/ecosystem.config.cjs
const path = require('path')

module.exports = {
  apps: [
    {
      name: 'flashcard-back',
      script: 'dist/main.js',
      cwd: path.join(__dirname, '..'),
      // Один процесс: Telegram-бот работает через long polling, два экземпляра конфликтуют
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '300M',
      env: { NODE_ENV: 'production', HOST: '127.0.0.1' },
    },
  ],
}
