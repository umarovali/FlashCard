'use client'

import { useTranslation } from 'react-i18next'
import { useSettings } from '@/store/settings'
import { Segmented } from '@/components/shared/ui'
import type { QuizDirection } from '@/lib/types'

/**
 * Как спрашивать: английское слово → перевод, вперемешку или перевод → английское слово.
 * Код языка перевода берём из настроек: EN → RU, EN → KG, EN → UZ.
 */
export default function DirectionPicker({
  value,
  onChange,
  layoutId,
  dictation = false,
  title,
  className = '',
}: {
  value: QuizDirection
  onChange: (value: QuizDirection) => void
  /** Уникальный на экране: по нему переезжает подсветка */
  layoutId: string
  /** В диктанте подсказка «напишите», а не «вспомните» */
  dictation?: boolean
  title?: string
  className?: string
}) {
  const { t } = useTranslation()
  const code = useSettings((s) => s.translationLang).toUpperCase()

  return (
    <div className={className}>
      {title && <p className="mb-2.5 text-[15px] text-ink">{title}</p>}
      <Segmented
        layoutId={layoutId}
        value={value}
        onChange={onChange}
        options={[
          { value: 'forward', label: `EN → ${code}` },
          { value: 'mixed', label: t('learn.dirMixed') },
          { value: 'reverse', label: `${code} → EN` },
        ]}
      />
      <p className="mt-2 text-xs text-muted">{t(`${dictation ? 'quiz.dirHintDictation' : 'learn.dirHint'}.${value}`)}</p>
    </div>
  )
}
