import axios from 'axios'
import { API_BASE, http } from '@/lib/api'
import { useAuth } from '@/store/auth'
import { useSettings } from '@/store/settings'
import { LANG_COOKIE } from '@/lib/lang'

/*
 * «Тетрадь» действий ученика для аналитики: что открыл, что нажал, с какого телефона.
 * События копятся и уходят пачкой — раз в 10 секунд или при сворачивании приложения,
 * чтобы не дёргать сервер на каждое нажатие. Сбои отправки ученик не замечает.
 */

interface QueuedEvent {
  name: string
  props?: Record<string, unknown>
  at: string
}

const FLUSH_DELAY = 10_000
const BATCH = 50
/** Если сервер долго недоступен — старые события выбрасываем, а не копим бесконечно */
const MAX_QUEUE = 200

let queue: QueuedEvent[] = []
let timer: ReturnType<typeof setTimeout> | undefined

export function track(name: string, props?: Record<string, unknown>) {
  if (typeof window === 'undefined' || !useAuth.getState().token) return
  queue.push({ name, props, at: new Date().toISOString() })
  if (queue.length > MAX_QUEUE) queue = queue.slice(-MAX_QUEUE)
  if (queue.length >= BATCH) flush()
  else if (!timer) timer = setTimeout(flush, FLUSH_DELAY)
}

function flush(closing = false) {
  clearTimeout(timer)
  timer = undefined
  const token = useAuth.getState().token
  if (!queue.length || !token) return
  const events = queue.splice(0, BATCH)

  if (closing) {
    // keepalive: запрос дойдёт, даже если вкладку уже закрывают
    void fetch(`${API_BASE}/events`, {
      method: 'POST',
      keepalive: true,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ events }),
    }).catch(() => {})
    return
  }
  http.post('/events', { events }).catch((e: unknown) => {
    // Нет сети — вернём в очередь и попробуем позже; ошибку сервера не повторяем
    if (axios.isAxiosError(e) && !e.response) {
      queue.unshift(...events)
      timer ??= setTimeout(flush, FLUSH_DELAY * 3)
    }
  })
}

/** Экран с id в адресе считаем одним экраном: /cards/123 → /cards/:id */
export const screenOf = (path: string) =>
  path.replace(/\/[0-9a-f]{8}-[0-9a-f-]{27,}(?=\/|$)/gi, '/:id').replace(/\/\d+(?=\/|$)/g, '/:id')

function device() {
  const ua = navigator.userAgent
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  const os = ios ? 'ios' : /Android/.test(ua) ? 'android' : /Windows/.test(ua) ? 'windows' : /Mac/.test(ua) ? 'mac' : 'other'
  const browser = /Telegram/i.test(ua)
    ? 'telegram'
    : /Instagram/i.test(ua)
      ? 'instagram'
      : /FBAN|FBAV/.test(ua)
        ? 'facebook'
        : /WhatsApp/i.test(ua)
          ? 'whatsapp'
          : /; wv\)/.test(ua)
            ? 'webview'
            : /SamsungBrowser/.test(ua)
              ? 'samsung'
              : /YaBrowser/.test(ua)
                ? 'yandex'
                : /EdgA?\//.test(ua)
                  ? 'edge'
                  : /CriOS|Chrome\//.test(ua)
                    ? 'chrome'
                    : /FxiOS|Firefox\//.test(ua)
                      ? 'firefox'
                      : /Safari\//.test(ua)
                        ? 'safari'
                        : ios
                          ? 'ios-webview'
                          : 'other'
  const standalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  return { os, browser, standalone, screen: `${window.screen.width}x${window.screen.height}` }
}

let lastOpen = 0
/** Через сколько тишины возвращение в приложение считаем новым открытием */
const SESSION_GAP = 30 * 60_000

/** Открытие приложения: при загрузке и при возвращении после 30 минут */
export function trackAppOpen() {
  if (Date.now() - lastOpen < SESSION_GAP) return
  lastOpen = Date.now()
  const { accent, translationLang, cardSkin } = useSettings.getState()
  track('app_open', {
    ...device(),
    lang: new RegExp(`(?:^|; )${LANG_COOKIE}=(\\w+)`).exec(document.cookie)?.[1] ?? 'ru',
    translationLang,
    accent,
    skin: cardSkin,
    theme: document.documentElement.classList.contains('dark') ? 'dark' : 'light',
  })
}

if (typeof window !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush(true)
    else trackAppOpen()
  })

  // Смена настроек — одной подпиской, а не в каждой кнопке
  const SETTINGS = {
    accent: 'accent_change',
    translationLang: 'translation_lang_change',
    cardSkin: 'skin_change',
    learnOnlyUnknown: 'learn_only_unknown_change',
    learnDirection: 'learn_direction_change',
  } as const
  useSettings.subscribe((state, prev) => {
    for (const [key, name] of Object.entries(SETTINGS) as [keyof typeof SETTINGS, string][]) {
      if (state[key] !== prev[key]) track(name, { value: state[key], from: prev[key] })
    }
  })
}
