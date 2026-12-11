import { NextResponse, type NextRequest } from 'next/server'

/**
 * Запросы /api/* Next пересылает на NestJS (rewrites в next.config), но IP клиента при этом
 * теряется — бэкенд видел всех как один адрес, и лимиты запросов (защита от перебора паролей)
 * были общими на всех пользователей. Передаём IP явно в X-Forwarded-For.
 *
 * В production лучше, чтобы /api шёл на бэкенд напрямую через nginx/Caddy — он сам
 * выставит X-Forwarded-For, и клиент не сможет подменить его своим заголовком.
 */
export function proxy(request: NextRequest) {
  const ip = request.headers.get('x-forwarded-for')
  if (!ip) return NextResponse.next()

  const headers = new Headers(request.headers)
  headers.set('x-forwarded-for', ip)
  return NextResponse.next({ request: { headers } })
}

export const config = { matcher: '/api/:path*' }
