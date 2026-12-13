import { NextResponse } from 'next/server'
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client'
import { IMAGE_TYPES, MAX_VIDEO_BYTES, VIDEO_TYPES } from '@/lib/media'

/** Бэкенд, который знает, кто админ (ADMIN_PHONES) */
const BACKEND = (process.env.NEXT_PUBLIC_API_URL || process.env.API_URL || 'http://localhost:3001').replace(/\/$/, '')

/**
 * Выдаёт браузеру админки одноразовый токен: файл идёт из браузера прямо в Vercel Blob,
 * мимо нашего сервера в РФ (там только ссылки). Токен — только админам: спрашиваем бэкенд /admin/me.
 */
export async function POST(request: Request) {
  const body = (await request.json()) as HandleUploadBody
  try {
    const result = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async () => {
        const me = await fetch(`${BACKEND}/api/admin/me`, {
          headers: { authorization: request.headers.get('authorization') ?? '' },
          cache: 'no-store',
        })
        if (!me.ok) throw new Error('NOT_ADMIN')
        return {
          allowedContentTypes: [...IMAGE_TYPES, ...VIDEO_TYPES],
          maximumSizeInBytes: MAX_VIDEO_BYTES,
          addRandomSuffix: true,
        }
      },
    })
    return NextResponse.json(result)
  } catch (error) {
    const message = (error as Error).message
    // Без BLOB_READ_WRITE_TOKEN (хранилище не подключено к проекту в Vercel) библиотека пишет про token
    const code = message === 'NOT_ADMIN' ? 'NOT_ADMIN' : /token/i.test(message) ? 'BLOB_NOT_CONNECTED' : 'UPLOAD_FAILED'
    return NextResponse.json({ error: code, message }, { status: code === 'NOT_ADMIN' ? 403 : 400 })
  }
}

/** Подключено ли хранилище: админка заранее показывает подсказку, а не ошибку после выбора файла */
export function GET() {
  return NextResponse.json({ connected: !!process.env.BLOB_READ_WRITE_TOKEN })
}
