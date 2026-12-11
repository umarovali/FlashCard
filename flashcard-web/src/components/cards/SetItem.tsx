'use client'

import Link from 'next/link'
import { ProgressBar } from 'antd-mobile'
import { RightOutline } from 'antd-mobile-icons'
import { useTranslation } from 'react-i18next'
import { formatDate } from '@/lib/format'
import { useLanguage } from '@/hooks/useLanguage'
import type { SetSummary } from '@/lib/types'

export default function SetItem({ set, href }: { set: SetSummary; href?: string }) {
  const { t } = useTranslation()
  const { lang } = useLanguage()
  const percent = set.cardsCount ? Math.round((set.knownCount / set.cardsCount) * 100) : 0

  return (
    <Link
      href={href ?? `/cards/${set.id}`}
      className="flex items-center gap-3 glass rounded-2xl p-3.5 transition-transform active:scale-[0.98]"
    >
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft font-display text-sm font-bold text-brand-text">
        {set.cardsCount}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-ink">{set.title}</p>
        <p className="mt-0.5 text-xs text-muted">
          {formatDate(set.createdAt, lang, { day: 'numeric', month: 'short' })}
          {set.rangeFrom && set.rangeTo ? ` · ${t('sets.range', { from: set.rangeFrom, to: set.rangeTo })}` : ''}
        </p>
        <div className="mt-2 flex items-center gap-2">
          <ProgressBar
            percent={percent}
            className="flex-1"
            style={{ '--track-width': '5px', '--fill-color': 'var(--success)', '--track-color': 'var(--line)' } as React.CSSProperties}
          />
          <span className="shrink-0 text-[11px] text-muted">
            {t('sets.progress', { known: set.knownCount, total: set.cardsCount })}
          </span>
        </div>
      </div>
      <RightOutline className="shrink-0 text-muted" />
    </Link>
  )
}
