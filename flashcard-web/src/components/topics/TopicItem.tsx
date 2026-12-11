'use client'

import Link from 'next/link'
import { ProgressBar } from 'antd-mobile'
import { RightOutline } from 'antd-mobile-icons'
import { useTranslation } from 'react-i18next'
import { TopicIcon, topicName } from '@/lib/topics'
import type { TopicSummary } from '@/lib/types'

/** Строка темы: иконка с градиентом, название, «выучено 5 из 12» — как у наборов */
export default function TopicItem({ topic, href }: { topic: TopicSummary; href: string }) {
  const { t } = useTranslation()
  const percent = topic.cardsCount ? Math.round((topic.knownCount / topic.cardsCount) * 100) : 0

  return (
    <Link href={href} className="glass flex items-center gap-3 rounded-2xl p-3.5 transition-transform active:scale-[0.98]">
      <TopicIcon topic={topic} size={42} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 font-semibold text-ink">
          <span className="truncate">{topicName(topic, t)}</span>
          {!topic.key && (
            <span className="shrink-0 rounded-full bg-brand-soft px-1.5 py-0.5 text-[10px] font-semibold text-brand-text">{t('topic.mine')}</span>
          )}
        </p>
        <div className="mt-2 flex items-center gap-2">
          <ProgressBar
            percent={percent}
            className="flex-1"
            style={{ '--track-width': '5px', '--fill-color': 'var(--success)', '--track-color': 'var(--line)' } as React.CSSProperties}
          />
          <span className="shrink-0 text-[11px] text-muted">{t('sets.progress', { known: topic.knownCount, total: topic.cardsCount })}</span>
        </div>
      </div>
      <RightOutline className="shrink-0 text-muted" />
    </Link>
  )
}
