// pm2 start deploy/ecosystem.config.cjs  (из папки flashcard-back на сервере)
module.exports = {
  apps: [
    {
      name: 'flashcard-back',
      script: 'dist/main.js',
      cwd: __dirname + '/..',
      // Один процесс: Telegram-бот работает через long polling, два экземпляра конфликтуют
      instances: 1,
      exec_mode: 'fork',
      max_memory_restart: '500M',
      env: { NODE_ENV: 'production', HOST: '127.0.0.1' },
    },
  ],
}
