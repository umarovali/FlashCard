import type { NextConfig } from 'next'
import { readFileSync } from 'fs'
import path from 'path'

// Версия из package.json — показываем внизу профиля, чтобы по жалобе ученика понять, что у него открыто
const { version } = JSON.parse(readFileSync(path.join(process.cwd(), 'package.json'), 'utf8')) as { version: string }

// Фронт ходит на /api/* своего же домена, Next проксирует на NestJS.
// Так нет проблем с CORS и сайт работает с телефона по IP компьютера.
const API_URL = process.env.API_URL ?? 'http://localhost:3001'

// С сервера бэкенда (Jino, РФ) Telegram заблокирован: бот ходит к api.telegram.org через Vercel
// (TELEGRAM_API_ROOT=https://<сайт>/tg на бэкенде). Пропускаем только запросы нашего бота —
// id бота это открытая часть токена до двоеточия, секретная часть сюда не попадает.
const TELEGRAM_BOT_ID = process.env.TELEGRAM_BOT_ID ?? '9084874090'

// Claude API из РФ тоже недоступен: сканер ходит через /claude (ANTHROPIC_BASE_URL на бэкенде).
// Без секрета прокси выключен; с ним пропускаются только запросы с заголовком x-proxy-secret.
const CLAUDE_PROXY_SECRET = process.env.CLAUDE_PROXY_SECRET

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_APP_VERSION: version },
  // В dev Next блокирует запросы с других устройств; разрешаем телефон в локальной сети
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.*.*.*'],
  // Значок «N» в углу перекрывал нижнее меню на телефоне
  devIndicators: false,
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${API_URL}/api/:path*` },
      { source: `/tg/:path(bot${TELEGRAM_BOT_ID}:.*)`, destination: 'https://api.telegram.org/:path' },
      ...(CLAUDE_PROXY_SECRET
        ? [
            {
              source: '/claude/:path*',
              has: [{ type: 'header' as const, key: 'x-proxy-secret', value: CLAUDE_PROXY_SECRET }],
              destination: 'https://api.anthropic.com/:path*',
            },
          ]
        : []),
    ]
  },
  experimental: {
    // Распознавание фото через ИИ может занять до минуты
    proxyTimeout: 120_000,
  },
}

export default nextConfig
