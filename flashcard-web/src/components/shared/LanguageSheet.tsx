'use client'

import { Popup } from 'antd-mobile'
import { FiCheck } from 'react-icons/fi'
import { LANG_NAMES } from '@/lib/lang'
import type { UiLang } from '@/lib/types'

/**
 * Выбор языка снизу экрана: названия на самих языках, без флагов
 * (флаг — это страна, а не язык; у кыргызского и узбекского он ещё и путает).
 * Одно окно для языка интерфейса (4 языка) и языка перевода (3 языка).
 */
export default function LanguageSheet<T extends UiLang>({
  visible,
  title,
  hint,
  langs,
  value,
  onChange,
  onClose,
}: {
  visible: boolean
  title: string
  hint?: string
  langs: readonly T[]
  value: T
  onChange: (lang: T) => void
  onClose: () => void
}) {
  return (
    <Popup visible={visible} onMaskClick={onClose} onClose={onClose} bodyClassName="!rounded-t-3xl !bg-surface">
      <div className="px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line" />
        <p className="font-display text-lg font-bold text-ink">{title}</p>
        {hint && <p className="mt-0.5 text-sm text-muted">{hint}</p>}
        <div role="radiogroup" aria-label={title} className="mt-4 flex flex-col gap-2">
          {langs.map((lang) => {
            const active = lang === value
            return (
              <button
                key={lang}
                role="radio"
                aria-checked={active}
                lang={lang === 'kg' ? 'ky' : lang}
                onClick={() => {
                  if (!active) onChange(lang)
                  onClose()
                }}
                className={`flex items-center justify-between rounded-2xl px-4 py-3.5 text-left text-[16px] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand/50 ${
                  active ? 'bg-brand-soft font-semibold text-brand-text ring-2 ring-inset ring-brand' : 'bg-surface-2 text-ink active:bg-line'
                }`}
              >
                {LANG_NAMES[lang]}
                {active && (
                  <span className="bg-hero flex h-6 w-6 items-center justify-center rounded-full text-white">
                    <FiCheck size={15} strokeWidth={3} aria-hidden />
                  </span>
                )}
              </button>
            )
          })}
        </div>
      </div>
    </Popup>
  )
}
