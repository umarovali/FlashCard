import { useSyncExternalStore } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/*
 * «Добавить на главный экран».
 * Chrome, Edge, Samsung Internet на Android присылают событие beforeinstallprompt —
 * тогда установка в одно касание. iPhone такого не умеет: там показываем инструкцию
 * «Поделиться → На экран „Домой“». Во встроенных браузерах (Telegram, Instagram)
 * установить нельзя вовсе — просим открыть сайт в обычном браузере.
 */

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const usePromptStore = create<{ deferred: BeforeInstallPromptEvent | null; installed: boolean }>(() => ({
  deferred: null,
  installed: false,
}))

// Событие приходит один раз вскоре после загрузки — слушаем с самого начала, а не со страницы с кнопкой
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // вместо стандартной плашки Chrome — наша кнопка
    usePromptStore.setState({ deferred: e as BeforeInstallPromptEvent })
  })
  window.addEventListener('appinstalled', () => usePromptStore.setState({ deferred: null, installed: true }))
}

/** Скрыть баннер на главной — кнопка в профиле остаётся */
export const useInstallBanner = create<{ dismissed: boolean; dismiss: () => void }>()(
  persist((set) => ({ dismissed: false, dismiss: () => set({ dismissed: true }) }), { name: 'flashcard-install' }),
)

interface Env {
  standalone: boolean
  ios: boolean
  inApp: boolean
}

let env: Env | null = null
function readEnv(): Env {
  if (env) return env
  const ua = navigator.userAgent
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)
  env = {
    standalone:
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    ios,
    // Telegram, Instagram, Facebook, WhatsApp, Android WebView; на iPhone встроенные браузеры без «Safari/» в UA
    inApp: /Telegram|Instagram|FBAN|FBAV|WhatsApp|; wv\)/i.test(ua) || (ios && !/Safari\//.test(ua)),
  }
  return env
}
const noSubscribe = () => () => {}

/**
 * prompt — установка в одно касание; ios / manual / inApp — показать инструкцию;
 * installed — уже открыто как приложение; null — ещё не знаем (рендер на сервере)
 */
export type InstallMode = 'prompt' | 'ios' | 'manual' | 'inApp' | 'installed'

export function useInstall() {
  const { deferred, installed } = usePromptStore()
  const current = useSyncExternalStore(noSubscribe, readEnv, () => null)

  let mode: InstallMode | null = null
  if (current) {
    if (current.standalone || installed) mode = 'installed'
    else if (deferred) mode = 'prompt'
    else if (current.inApp) mode = 'inApp'
    else if (current.ios) mode = 'ios'
    else mode = 'manual'
  }

  /** Системное окно установки; событие одноразовое — после ответа забываем его */
  const prompt = async () => {
    if (!deferred) return false
    await deferred.prompt()
    const { outcome } = await deferred.userChoice
    usePromptStore.setState({ deferred: null, installed: outcome === 'accepted' })
    return outcome === 'accepted'
  }

  return { mode, prompt }
}
