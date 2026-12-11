'use client'

import Link from 'next/link'
import { useTranslation } from 'react-i18next'
import { FiPlayCircle, FiCheckCircle } from 'react-icons/fi'
import { useStats } from '@/lib/queries'

/** Подсказка «пора повторить» — показывается, только если есть невыученные карточки */
export default function StudyCard() {
  const { t } = useTranslation()
  const { data } = useStats()
  if (!data || data.totalCards === 0) return null

  const left = data.totalCards - data.knownCards
  const done = data.reviewedToday

  return (
    <div className="mb-4 px-4">
      <Link href="/learn" className="flex items-center gap-3 glass rounded-2xl p-3.5 transition-transform active:scale-[0.98]">
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl ${done ? 'bg-[var(--other-bg)] text-[var(--other-fg)]' : 'bg-hero text-white'}`}>
          {done ? <FiCheckCircle size={22} /> : <FiPlayCircle size={22} />}
        </div>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-ink">{t('home.studyTitle')}</p>
          <p className="text-xs text-muted">{done ? t('home.studyDone') : t('home.studyText', { count: left })}</p>
        </div>
        <span className="bg-hero rounded-xl px-3 py-1.5 text-sm font-semibold text-white">{t('home.studyButton')}</span>
      </Link>
    </div>
  )
}
