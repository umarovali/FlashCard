import i18next, { type i18n } from 'i18next'
import { initReactI18next } from 'react-i18next'
import ru from '@/locales/ru.json'
import kg from '@/locales/kg.json'
import uz from '@/locales/uz.json'
import en from '@/locales/en.json'
import { UI_LANGS, type UiLang } from './types'

/**
 * Свой экземпляр i18next на каждого провайдера (а не общий синглтон):
 * на сервере запросы разных пользователей не мешают друг другу,
 * а initAsync: false даёт переводы сразу, без «мигания» ключей.
 */
const resources = {
  ru: { translation: ru },
  kg: { translation: kg },
  uz: { translation: uz },
  en: { translation: en },
}

/**
 * Только для разработки: после правки locales/*.json код обновляется без перезагрузки,
 * а созданный ранее экземпляр i18next хранит старые строки — подкладываем ему новые
 */
export function syncResources(instance: i18n) {
  for (const [lng, { translation }] of Object.entries(resources)) {
    instance.addResourceBundle(lng, 'translation', translation, true, true)
  }
  void instance.changeLanguage(instance.language) // перерисовать тексты
}

export function createI18n(lang: UiLang): i18n {
  const instance = i18next.createInstance()
  instance.use(initReactI18next).init({
    resources,
    lng: lang,
    fallbackLng: 'ru',
    supportedLngs: [...UI_LANGS],
    interpolation: { escapeValue: false },
    initAsync: false,
    react: { useSuspense: false },
  })
  if (liveInstances) liveInstances.add(instance)
  return instance
}

/**
 * Только для разработки, только в браузере: экземпляры, которые сейчас на странице.
 * После правки locales/*.json этот модуль выполняется заново и сам подкладывает им новые строки —
 * раньше это делал только эффект в Providers, и он срабатывал не всегда (на экране были ключи).
 */
const store = globalThis as { __flashcardI18n?: Set<i18n> }
const liveInstances =
  process.env.NODE_ENV !== 'production' && typeof window !== 'undefined'
    ? (store.__flashcardI18n ??= new Set())
    : null
liveInstances?.forEach(syncResources)
