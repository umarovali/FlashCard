'use client'

import { useParams } from 'next/navigation'
import { useTranslation } from 'react-i18next'
import { useTopic } from '@/lib/queries'
import LearnSession from '@/components/learn/LearnSession'
import { ErrorState } from '@/components/shared/ui'

/** «Учить» по теме — та же сессия, что у наборов; прогресс общий, потому что карточки те же */
export default function LearnTopicPage() {
  const { id } = useParams<{ id: string }>()
  const { t } = useTranslation()
  const { data, isError, refetch } = useTopic(id)

  if (isError) return <ErrorState onRetry={refetch} />
  if (!data) return <div className="flex min-h-dvh items-center justify-center text-muted">{t('common.loading')}</div>
  return <LearnSession cards={data.cards} backHref="/learn" />
}
