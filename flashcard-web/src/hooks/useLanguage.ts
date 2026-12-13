'use client'

import { useTranslation } from 'react-i18next'
import { LANG_COOKIE } from '@/lib/lang'
import { HTML_LANG } from '@/lib/format'
import type { UiLang } from '@/lib/types'
import { track } from '@/lib/track'

export function useLanguage() {
  const { i18n } = useTranslation()

  const changeLanguage = (lang: UiLang) => {
    if (lang !== i18n.resolvedLanguage) track('lang_change', { value: lang, from: i18n.resolvedLanguage })
    i18n.changeLanguage(lang)
    // Cookie читает сервер (layout), поэтому после перезагрузки язык сразу правильный
    document.cookie = `${LANG_COOKIE}=${lang}; path=/; max-age=31536000; samesite=lax`
    document.documentElement.lang = HTML_LANG[lang]
  }

  return { lang: (i18n.resolvedLanguage ?? 'ru') as UiLang, changeLanguage }
}
