import { UI_LANGS, type UiLang } from './types'

// Без импортов React — этот файл используется и в серверном layout
export const LANG_COOKIE = 'flashcard-lang'

export const isUiLang = (value: unknown): value is UiLang => UI_LANGS.includes(value as UiLang)

/** Названия языков на них самих: так их узнают при любом языке интерфейса */
export const LANG_NAMES: Record<UiLang, string> = {
  ru: 'Русский',
  kg: 'Кыргызча',
  uz: "O'zbekcha",
  en: 'English',
}

/** Код языка браузера (ky, uz-Latn, en-US…) → язык интерфейса */
function fromBrowserCode(code: string): UiLang | null {
  const base = code.trim().toLowerCase().split(/[-_]/)[0]
  if (base === 'ky') return 'kg'
  if (base === 'uz' || base === 'ru' || base === 'en') return base
  return null
}

/**
 * Язык для того, кто ещё не выбирал его сам: по заголовку Accept-Language.
 * Берём первый из знакомых нам языков в порядке предпочтения; по умолчанию — русский.
 */
export function detectUiLang(acceptLanguage: string | null | undefined): UiLang {
  if (!acceptLanguage) return 'ru'
  const ranked = acceptLanguage
    .split(',')
    .map((part, i) => {
      const [code, ...params] = part.split(';')
      const q = params.map((p) => /^\s*q=([\d.]+)/.exec(p)?.[1]).find(Boolean)
      return { code, q: q ? Number(q) : 1, i }
    })
    .filter((x) => x.q > 0)
    .sort((a, b) => b.q - a.q || a.i - b.i)
  for (const { code } of ranked) {
    const lang = fromBrowserCode(code)
    if (lang) return lang
  }
  return 'ru'
}

/**
 * Язык интерфейса вне React (для аналитики): его держит <html lang> — ставит layout
 * и обновляет useLanguage. Cookie для этого не годится: у тех, кто язык не выбирал, её нет.
 */
export function currentUiLang(): UiLang {
  const html = typeof document === 'undefined' ? '' : document.documentElement.lang
  if (html === 'ky') return 'kg'
  return isUiLang(html) ? html : 'ru'
}
