export const PARTS_OF_SPEECH = ['noun', 'verb', 'adjective', 'phrase', 'other'] as const
export type PartOfSpeech = (typeof PARTS_OF_SPEECH)[number]

export const TRANSLATION_LANGS = ['ru', 'kg', 'uz'] as const
export type TranslationLang = (typeof TRANSLATION_LANGS)[number]

export type Translation = { ru: string; kg?: string; uz?: string }

export const PHONE_REGEX = /^\+996\d{9}$/
export const PHONE_MESSAGE = 'Phone number must be in format +996XXXXXXXXX'

export const BCRYPT_ROUNDS = 10

/** Часовой пояс учеников (Кыргызстан, UTC+6 без перехода на летнее время): «сегодня» для лимитов и аналитики */
export const APP_TIMEZONE = 'Asia/Bishkek'
const APP_UTC_OFFSET_MS = 6 * 3600_000

/** Начало сегодняшнего дня по времени Бишкека */
export function startOfToday(now = Date.now()) {
  const day = 86_400_000
  return new Date(Math.floor((now + APP_UTC_OFFSET_MS) / day) * day - APP_UTC_OFFSET_MS)
}
