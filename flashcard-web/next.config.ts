import type { NextConfig } from 'next'

// Фронт ходит на /api/* своего же домена, Next проксирует на NestJS.
// Так нет проблем с CORS и сайт работает с телефона по IP компьютера.
const API_URL = process.env.API_URL ?? 'http://localhost:3001'

const nextConfig: NextConfig = {
  // В dev Next блокирует запросы с других устройств; разрешаем телефон в локальной сети
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.*.*.*'],
  // Значок «N» в углу перекрывал нижнее меню на телефоне
  devIndicators: false,
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/api/:path*` }]
  },
  experimental: {
    // Распознавание фото через ИИ может занять до минуты
    proxyTimeout: 120_000,
  },
}

export default nextConfig
