import type { UiLang } from './types'

/** Код языка интерфейса → локаль для Intl (дата, числа) */
export const INTL_LOCALE: Record<UiLang, string> = { ru: 'ru-RU', kg: 'ky-KG', uz: 'uz-Latn-UZ', en: 'en-GB' }

/** Атрибут <html lang>: для кыргызского ISO-код — ky */
export const HTML_LANG: Record<UiLang, string> = { ru: 'ru', kg: 'ky', uz: 'uz', en: 'en' }

export const formatDate = (iso: string | Date, lang: UiLang, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) =>
  new Intl.DateTimeFormat(INTL_LOCALE[lang], opts).format(new Date(iso))

/** +996700123456 → +996 700 123 456 */
export const formatPhone = (phone: string) =>
  phone.replace(/^(\+996)(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3 $4')

export const shuffle = <T,>(arr: T[]) => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
