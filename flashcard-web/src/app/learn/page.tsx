'use client'

import Link from 'next/link'
import { Button, List, Switch } from 'antd-mobile'
import { useTranslation } from 'react-i18next'
import { motion } from 'motion/react'
import { FiCamera, FiCheckSquare, FiEdit3, FiLayers } from 'react-icons/fi'
import { RightOutline } from 'antd-mobile-icons'
import { useSets, useStats } from '@/lib/queries'
import { useSettings } from '@/store/settings'
import { useQuizSettings } from '@/store/quiz'
import type { QuizMode } from '@/lib/types'
import SetItem from '@/components/cards/SetItem'
import { EmptyState, ErrorState, FadeIn, ListSkeleton, PageHeader, Section, Segmented } from '@/components/shared/ui'
import TopicsList from '@/components/topics/TopicsList'
import DirectionPicker from '@/components/learn/DirectionPicker'
import { useUi } from '@/store/ui'

export default function LearnPage() {
  const { t } = useTranslation()
  const { data: sets, isPending, isError, refetch } = useSets()
  const { data: stats } = useStats()
  const onlyUnknown = useSettings((s) => s.learnOnlyUnknown)
  const setOnlyUnknown = useSettings((s) => s.setLearnOnlyUnknown)
  const direction = useSettings((s) => s.learnDirection)
  const setDirection = useSettings((s) => s.setLearnDirection)
  const tab = useUi((s) => s.libraryTab)
  const setTab = useUi((s) => s.setLibraryTab)

  return (
    <>
      <PageHeader title={t('learn.title')} subtitle={t('learn.subtitle')} />
      <div className="flex flex-col gap-4 px-4">
        {!!sets?.length && (
          <div className="grid grid-cols-2 gap-3">
            <QuizTile mode="test" icon={<FiCheckSquare size={20} />} title={t('quiz.modeTest')} hint={t('quiz.testHint')} />
            <QuizTile mode="dictation" icon={<FiEdit3 size={20} />} title={t('quiz.modeDictation')} hint={t('quiz.dictationHint')} />
          </div>
        )}

        <Section>
          <List className="section-list">
            <List.Item extra={<Switch checked={onlyUnknown} onChange={setOnlyUnknown} />}>{t('learn.onlyUnknown')}</List.Item>
          </List>
          <DirectionPicker
            layoutId="learn-direction"
            title={t('learn.direction')}
            value={direction}
            onChange={setDirection}
            className="border-t border-line px-4 pb-4 pt-3"
          />
        </Section>

        {!!sets?.length && (
          <Segmented
            layoutId="learn-tab"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'sets', label: t('topic.tabSets') },
              { value: 'topics', label: t('topic.tabTopics') },
            ]}
          />
        )}

        {tab === 'topics' && !!sets?.length ? (
          <TopicsList forLearning hrefFor={(topic) => `/learn/topics/${topic.id}`} />
        ) : isPending ? (
          <ListSkeleton />
        ) : isError ? (
          <ErrorState onRetry={refetch} />
        ) : sets.length === 0 ? (
          <EmptyState
            icon={<FiCamera />}
            title={t('learn.noSets')}
            action={
              <Link href="/scan">
                <Button color="primary" shape="rounded">
                  {t('home.scanNow')}
                </Button>
              </Link>
            }
          />
        ) : (
          <div className="flex flex-col gap-3">
            {sets.length > 1 && (
              <Link href="/learn/all" className="flex items-center gap-3 bg-hero rounded-2xl p-4 text-white transition-transform active:scale-[0.98]">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/15">
                  <FiLayers size={20} />
                </div>
                <div className="flex-1">
                  <p className="font-semibold">{t('learn.allCards')}</p>
                  {stats && (
                    <p className="text-xs text-white/70">{t('sets.progress', { known: stats.knownCards, total: stats.totalCards })}</p>
                  )}
                </div>
                <RightOutline />
              </Link>
            )}
            {sets.map((set, i) => (
              <FadeIn key={set.id} index={i + 1}>
                <SetItem set={set} href={`/learn/${set.id}`} />
              </FadeIn>
            ))}
          </div>
        )}
      </div>
    </>
  )
}

/** Вход в тест или диктант: запоминаем режим и открываем настройку теста */
function QuizTile({ mode, icon, title, hint }: { mode: QuizMode; icon: React.ReactNode; title: string; hint: string }) {
  const update = useQuizSettings((s) => s.update)
  return (
    <motion.div whileTap={{ scale: 0.97 }}>
      <Link href="/learn/quiz" onClick={() => update({ mode })} className="glass flex flex-col gap-2 rounded-2xl p-4">
        <span className="bg-hero flex h-10 w-10 items-center justify-center rounded-xl text-white">{icon}</span>
        <span className="font-display font-bold text-ink">{title}</span>
        <span className="text-xs text-muted">{hint}</span>
      </Link>
    </motion.div>
  )
}
