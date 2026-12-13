import { upload } from '@vercel/blob/client'
import { useAuth } from '@/store/auth'
import { IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, MAX_VIDEO_SECONDS, VIDEO_TYPES } from './media'

export type MediaKind = 'image' | 'video'
export interface Uploaded {
  url: string
  /** Длина видео в секундах (округлено вверх) */
  duration?: number
}

const MB = 1024 * 1024

/** Размеры и длина видео — до загрузки, чтобы не ждать отказа хранилища */
function videoMeta(file: File) {
  return new Promise<{ duration: number; width: number; height: number }>((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.onloadedmetadata = () => {
      resolve({ duration: video.duration, width: video.videoWidth, height: video.videoHeight })
      URL.revokeObjectURL(url)
    }
    video.onerror = () => {
      reject(new Error('Не удалось прочитать видео. Нужен MP4 (H.264)'))
      URL.revokeObjectURL(url)
    }
    video.src = url
  })
}

/** Проверка файла: ошибка — понятным текстом для админа */
export async function checkMedia(file: File, kind: MediaKind): Promise<{ duration?: number }> {
  if (kind === 'image') {
    if (!IMAGE_TYPES.includes(file.type)) throw new Error('Картинка должна быть JPG, PNG или WebP')
    if (file.size > MAX_IMAGE_BYTES) throw new Error(`Картинка больше ${MAX_IMAGE_BYTES / MB} МБ — сожмите её`)
    return {}
  }
  if (!VIDEO_TYPES.includes(file.type)) throw new Error('Видео должно быть в формате MP4')
  if (file.size > MAX_VIDEO_BYTES) throw new Error(`Видео больше ${MAX_VIDEO_BYTES / MB} МБ — сожмите его`)
  const meta = await videoMeta(file)
  if (meta.duration > MAX_VIDEO_SECONDS + 0.5) throw new Error(`Видео длиннее ${MAX_VIDEO_SECONDS} секунд`)
  if (meta.width > meta.height) throw new Error('Видео должно быть вертикальным (как сторис в телефоне)')
  return { duration: Math.max(2, Math.ceil(meta.duration)) }
}

/** Загрузка в хранилище из браузера; onProgress — проценты 0–100 */
export async function uploadMedia(file: File, kind: MediaKind, onProgress?: (percent: number) => void): Promise<Uploaded> {
  const { duration } = await checkMedia(file, kind)
  const name = file.name.toLowerCase().replace(/[^a-z0-9.]+/g, '-').replace(/^-+/, '') || kind
  try {
    const blob = await upload(`stories/${name}`, file, {
      access: 'public',
      handleUploadUrl: '/blob-upload',
      headers: { Authorization: `Bearer ${useAuth.getState().token ?? ''}` },
      multipart: file.size > 5 * MB,
      onUploadProgress: ({ percentage }) => onProgress?.(Math.round(percentage)),
    })
    return { url: blob.url, duration }
  } catch {
    // Библиотека не передаёт ответ /blob-upload — уточняем причину отдельным запросом
    if (!(await storageConnected())) throw new Error(NOT_CONNECTED)
    throw new Error('Не удалось загрузить файл. Проверьте интернет или войдите в админку заново')
  }
}

export const NOT_CONNECTED =
  'Хранилище файлов не подключено: в Vercel откройте проект flashcard-admin → Storage → Create → Blob. Пока можно вставить ссылку на файл'

/** Подключено ли хранилище Vercel Blob к админке */
export async function storageConnected() {
  try {
    const res = await fetch('/blob-upload', { cache: 'no-store' })
    return ((await res.json()) as { connected: boolean }).connected
  } catch {
    return false
  }
}
