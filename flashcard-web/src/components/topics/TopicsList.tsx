'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { FiChevronDown, FiPlus } from 'react-icons/fi'
import { useTopics } from '@/lib/queries'
import { EmptyState, ErrorState, FadeIn, ListSkeleton } from '@/components/shared/ui'
import TopicItem from './TopicItem'
import TopicEditor from './TopicEditor'
import type { TopicSummary } from '@/lib/types'

/**
 * Список тем: свои сверху, затем готовые. Скрытые — в свёрнутом блоке внизу.
 * forLearning — для «Учить»: без кнопки «Создать» и без пустых тем (учить в них нечего).
 */
export default function TopicsList({ hrefFor, forLearning = false }: { hrefFor: (topic: TopicSummary) => string; forLearning?: boolean }) {
  const { t } = useTranslation()
  const router = useRouter()
  const { data, isPending, isError, refetch } = useTopics()
  const [creating, setCreating] = useState(false)
  const [showHidden, setShowHidden] = useState(false)

  if (isPending) return <ListSkeleton />
  if (isError) return <ErrorState onRetry={refetch} />

  const usable = forLearning ? data.filter((topic) => topic.cardsCount > 0) : data
  const visible = usable.filter((topic) => !topic.hidden)
  const hidden = usable.filter((topic) => topic.hidden)

  return (
    <div className="flex flex-col gap-3">
      {!forLearning && (
        <motion.button
          whileTap={{ scale: 0.98 }}
          onClick={() => setCreating(true)}
          className="flex items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-brand/30 py-3.5 font-semibold text-brand-text active:bg-brand-soft"
        >
          <FiPlus size={18} /> {t('topic.create')}
        </motion.button>
      )}

      {visible.length === 0 && hidden.length === 0 ? (
        <EmptyState title={t('topic.empty')} text={t('topic.emptyHint')} />
      ) : (
        visible.map((topic, i) => (
          <FadeIn key={topic.id} index={i}>
            <TopicItem topic={topic} href={hrefFor(topic)} />
          </FadeIn>
        ))
      )}

      {hidden.length > 0 && (
        <>
          <button onClick={() => setShowHidden((v) => !v)} className="mt-1 flex items-center justify-center gap-1.5 py-2 text-sm font-medium text-muted">
            {t('topic.hidden')} · {hidden.length}
            <motion.span animate={{ rotate: showHidden ? 180 : 0 }}>
              <FiChevronDown />
            </motion.span>
          </button>
          <AnimatePresence initial={false}>
            {showHidden && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="flex flex-col gap-3 overflow-hidden opacity-70"
              >
                {hidden.map((topic) => (
                  <TopicItem key={topic.id} topic={topic} href={hrefFor(topic)} />
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </>
      )}

      <TopicEditor visible={creating} onClose={() => setCreating(false)} onCreated={(topic) => router.push(`/cards/topics/${topic.id}`)} />
    </div>
  )
}
