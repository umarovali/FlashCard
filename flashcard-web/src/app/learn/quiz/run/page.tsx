'use client'

import { Suspense, useMemo, useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { motion } from 'motion/react'
import { Button, SpinLoading } from 'antd-mobile'
import { useTranslation } from 'react-i18next'
import { useCreateQuizResult, useQuizCards } from '@/lib/queries'
import { parseQuizRun, pickReversed, type QuizRun } from '@/lib/quiz'
import { errorMessage } from '@/lib/errors'
import { useSettings } from '@/store/settings'
import TestRun from '@/components/quiz/TestRun'
import DictationRun from '@/components/quiz/DictationRun'
import QuizResultLoader from '@/components/quiz/QuizResultLoader'
import { EmptyState, ErrorState } from '@/components/shared/ui'
import type { Card, QuizAnswer } from '@/lib/types'

const Loading = ({ text }: { text: string }) => (
  <div className="flex min-h-dvh flex-col items-center justify-center gap-3 text-muted">
    <SpinLoading color="primary" />
    <p className="text-sm">{text}</p>
  </div>
)

export default function QuizRunPage() {
  const { t } = useTranslation()
  return (
    <Suspense fallback={<Loading text={t('common.loading')} />}>
      <QuizRunLoader />
    </Suspense>
  )
}

function QuizRunLoader() {
  const { t } = useTranslation()
  const search = useSearchParams()
  const key = search.toString()
  const run = useMemo(() => parseQuizRun(new URLSearchParams(key)), [key])
  const { setIds, topicIds, cardIds, unitFrom, unitTo, count } = run
  const query = useQuizCards({ setIds, topicIds, cardIds, unitFrom, unitTo, count }, search.get('r') ?? '')

  if (query.isError) return <ErrorState onRetry={query.refetch} />
  if (!query.data) return <Loading text={t('common.loading')} />
  if (query.data.length === 0)
    return (
      <div className="pt-20">
        <EmptyState title={t('quiz.empty')} action={<Button color="primary" onClick={() => history.back()}>{t('common.back')}</Button>} />
      </div>
    )
  // key: новая выборка («Пройти ещё раз») начинает тест с чистого листа
  return <QuizSession key={key} cards={query.data} run={run} />
}

function QuizSession({ cards, run }: { cards: Card[]; run: QuizRun }) {
  const { t } = useTranslation()
  const lang = useSettings((s) => s.translationLang)
  const save = useCreateQuizResult()
  const [answers, setAnswers] = useState<QuizAnswer[] | null>(null)
  // Направление каждой карточки выбираем один раз на старте
  const [reversed] = useState(() => pickReversed(run.direction, cards.length))

  const finish = (list: QuizAnswer[]) => {
    setAnswers(list)
    save.mutate({ mode: run.mode, direction: run.direction, lang, items: list })
  }

  if (save.data)
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="pt-[env(safe-area-inset-top)]">
        <QuizResultLoader id={save.data.id} />
      </motion.div>
    )

  if (answers) {
    if (save.isError)
      return (
        <div className="pt-20">
          <EmptyState
            title={t('quiz.saveError')}
            text={errorMessage(save.error, t)}
            action={
              <Button color="primary" onClick={() => finish(answers)}>
                {t('common.retry')}
              </Button>
            }
          />
        </div>
      )
    return <Loading text={run.mode === 'dictation' ? t('quiz.checking') : t('common.loading')} />
  }

  return run.mode === 'dictation' ? (
    <DictationRun cards={cards} reversed={reversed} onFinish={finish} />
  ) : (
    <TestRun cards={cards} reversed={reversed} onFinish={finish} />
  )
}
