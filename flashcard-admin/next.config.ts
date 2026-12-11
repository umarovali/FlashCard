import type { NextConfig } from 'next'

// Панель ходит на /api/* своего домена, Next проксирует на NestJS (как и сайт учеников)
const API_URL = process.env.API_URL ?? 'http://localhost:3001'

const nextConfig: NextConfig = {
  devIndicators: false,
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_URL}/api/:path*` }]
  },
}

export default nextConfig
