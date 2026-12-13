/**
 * Правила для файлов историй — общие для браузера (проверка до загрузки) и для /blob-upload (сервер).
 * Хранилище сейчас Vercel Blob; если переедем (например, на Cloudflare R2), меняется только upload.ts и /blob-upload.
 */
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
export const VIDEO_TYPES = ['video/mp4']
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const MAX_VIDEO_BYTES = 20 * 1024 * 1024
export const MAX_VIDEO_SECONDS = 60
