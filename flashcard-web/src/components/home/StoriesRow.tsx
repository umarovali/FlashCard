'use client'
/* eslint-disable @next/next/no-img-element -- файлы историй уже лежат в Vercel Blob; next/image тратил бы ещё и лимит оптимизации Vercel */

import { useCallback, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useStories } from '@/lib/queries'
import type { Story } from '@/lib/types'
import StoryViewer from '@/components/stories/StoryViewer'

/**
 * Истории — ряд плиток-квадратов на главной. Непросмотренные — с цветной рамкой и первыми в ряду.
 * Нет активных историй — ряда нет совсем.
 */
export default function StoriesRow() {
  const { t } = useTranslation()
  const { data } = useStories()
  // Список запоминаем на момент открытия: пока смотрим, плитки «просмотрено» не переставляются
  const [open, setOpen] = useState<{ list: Story[]; index: number } | null>(null)
  const close = useCallback(() => setOpen(null), [])

  if (!data?.length) return null

  return (
    <section aria-label={t('stories.title')} className="mb-4">
      <div className="flex snap-x scroll-px-4 gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {data.map((story, index) => (
          <button
            key={story.id}
            onClick={() => setOpen({ list: data, index })}
            className={`shrink-0 snap-start rounded-[22px] p-[2.5px] outline-none transition-transform focus-visible:ring-2 focus-visible:ring-brand/50 active:scale-95 ${
              story.seen ? 'bg-line' : 'bg-hero'
            }`}
          >
            <span className="relative block h-[100px] w-[84px] overflow-hidden rounded-[19.5px] border-2 border-bg bg-surface-2">
              <img src={story.cover} alt="" loading="lazy" draggable={false} className="h-full w-full object-cover" />
              <span className="absolute inset-x-0 bottom-0 line-clamp-3 bg-linear-to-t from-black/75 via-black/35 to-transparent px-1.5 pb-1.5 pt-6 text-left text-[11px] font-semibold leading-tight text-white">
                {story.title}
              </span>
            </span>
          </button>
        ))}
      </div>
      {open && <StoryViewer stories={open.list} startIndex={open.index} onClose={close} />}
    </section>
  )
}
