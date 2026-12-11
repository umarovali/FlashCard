'use client'

import { useParams } from 'next/navigation'
import { useTranslation } from 'react-i18next'
import { PageHeader } from '@/components/shared/ui'
import QuizResultLoader from '@/components/quiz/QuizResultLoader'

export default function QuizResultPage() {
  const { id } = useParams<{ id: string }>()
  const { t } = useTranslation()
  return (
    <>
      <PageHeader title={t('quiz.title')} back="/learn/quiz" />
      <QuizResultLoader id={id} />
    </>
  )
}
