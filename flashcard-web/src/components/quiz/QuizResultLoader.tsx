'use client'

import { useTranslation } from 'react-i18next'
import { useQuizResult } from '@/lib/queries'
import { ErrorState } from '@/components/shared/ui'
import QuizResultView from './QuizResultView'

/** Результат из кэша по id: после «Засчитать» экран сразу показывает новый итог */
export default function QuizResultLoader({ id }: { id: string }) {
  const { t } = useTranslation()
  const { data, isError, refetch } = useQuizResult(id)
  if (isError) return <ErrorState onRetry={refetch} />
  if (!data) return <p className="py-20 text-center text-muted">{t('common.loading')}</p>
  return <QuizResultView result={data} />
}
