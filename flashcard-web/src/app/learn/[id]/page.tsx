'use client'

import { useParams } from 'next/navigation'
import { useTranslation } from 'react-i18next'
import { useAllCards, useSet } from '@/lib/queries'
import LearnSession from '@/components/learn/LearnSession'
import { ErrorState } from '@/components/shared/ui'
import type { Card } from '@/lib/types'

export default function LearnSessionPage() {
  const { id } = useParams<{ id: string }>()
  const isAll = id === 'all'
  const { t } = useTranslation()

  const setQuery = useSet(isAll ? '' : id)
  const allQuery = useAllCards(isAll)
  const query = isAll ? allQuery : setQuery
  const cards: Card[] | undefined = isAll ? allQuery.data : setQuery.data?.cards

  if (query.isError) return <ErrorState onRetry={query.refetch} />
  if (!cards) return <div className="flex min-h-dvh items-center justify-center text-muted">{t('common.loading')}</div>
  // Сессия монтируется один раз с готовыми карточками — фоновые refetch её не сбивают
  return <LearnSession cards={cards} />
}
