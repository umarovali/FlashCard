'use client'

import Link from 'next/link'
import { Button } from 'antd-mobile'
import { useTranslation } from 'react-i18next'
import { FiCamera } from 'react-icons/fi'
import { useSets } from '@/lib/queries'
import SetItem from '@/components/cards/SetItem'
import { EmptyState, ErrorState, FadeIn, ListSkeleton } from '@/components/shared/ui'

export default function RecentSets() {
  const { t } = useTranslation()
  const { data, isPending, isError, refetch } = useSets(3)

  return (
    <div className="mb-4 px-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold text-ink">{t('home.recentSets')}</p>
        {!!data?.length && (
          <Link href="/cards" className="text-sm font-medium text-brand-text">
            {t('home.seeAll')}
          </Link>
        )}
      </div>

      {isPending ? (
        <ListSkeleton rows={2} />
      ) : isError ? (
        <ErrorState onRetry={refetch} />
      ) : data.length === 0 ? (
        <div className="glass rounded-2xl">
          <EmptyState
            icon={<FiCamera />}
            title={t('home.noCards')}
            text={t('home.startHint')}
            action={
              <Link href="/scan">
                <Button color="primary" shape="rounded">
                  {t('home.scanNow')}
                </Button>
              </Link>
            }
          />
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          {data.map((set, i) => (
            <FadeIn key={set.id} index={i}>
              <SetItem set={set} />
            </FadeIn>
          ))}
        </div>
      )}
    </div>
  )
}
