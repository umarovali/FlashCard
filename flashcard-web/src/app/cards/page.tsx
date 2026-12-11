'use client'

import { useDeferredValue, useState } from 'react'
import Link from 'next/link'
import { Button, Dialog, SearchBar, SwipeAction, Toast } from 'antd-mobile'
import { useTranslation } from 'react-i18next'
import { FiCamera } from 'react-icons/fi'
import { useDeleteSet, useRenameSet, useSets } from '@/lib/queries'
import { errorMessage } from '@/lib/errors'
import SetItem from '@/components/cards/SetItem'
import RenameDialog from '@/components/cards/RenameDialog'
import { EmptyState, ErrorState, FadeIn, ListSkeleton, PageHeader, Segmented } from '@/components/shared/ui'
import TopicsList from '@/components/topics/TopicsList'
import { useUi } from '@/store/ui'
import type { SetSummary } from '@/lib/types'

export default function CardsPage() {
  const { t } = useTranslation()
  const { data, isPending, isError, refetch } = useSets()
  const deleteSet = useDeleteSet()
  const renameSet = useRenameSet()
  const [query, setQuery] = useState('')
  const tab = useUi((s) => s.libraryTab)
  const setTab = useUi((s) => s.setLibraryTab)
  const [renaming, setRenaming] = useState<SetSummary | null>(null)
  const deferred = useDeferredValue(query.trim().toLowerCase())

  const list = data?.filter((s) => s.title.toLowerCase().includes(deferred)) ?? []

  const confirmDelete = async (set: SetSummary) => {
    const ok = await Dialog.confirm({
      content: t('sets.deleteConfirm', { title: set.title }),
      confirmText: <span className="text-danger">{t('common.delete')}</span>,
      cancelText: t('common.cancel'),
    })
    if (!ok) return
    deleteSet.mutate(set.id, {
      onSuccess: () => Toast.show({ icon: 'success', content: t('common.deleted') }),
      onError: (e) => Toast.show({ icon: 'fail', content: errorMessage(e, t) }),
    })
  }

  return (
    <>
      <PageHeader title={tab === 'topics' ? t('topic.topics') : t('sets.title')} />
      <div className="px-4">
        <div className="mb-4">
          <Segmented
            layoutId="cards-tab"
            value={tab}
            onChange={setTab}
            options={[
              { value: 'sets', label: t('topic.tabSets') },
              { value: 'topics', label: t('topic.tabTopics') },
            ]}
          />
        </div>

        {tab === 'topics' ? (
          <TopicsList hrefFor={(topic) => `/cards/topics/${topic.id}`} />
        ) : (
          <>
            {!!data?.length && (
              <SearchBar
                placeholder={t('sets.search')}
                value={query}
                onChange={setQuery}
                className="mb-4"
                style={
                  {
                    '--background': 'var(--glass)',
                    '--border-radius': '14px',
                    '--height': '42px',
                  } as React.CSSProperties
                }
              />
            )}

            {isPending ? (
              <ListSkeleton />
            ) : isError ? (
              <ErrorState onRetry={refetch} />
            ) : data.length === 0 ? (
              <EmptyState
                icon={<FiCamera />}
                title={t('sets.empty')}
                text={t('sets.emptyHint')}
                action={
                  <Link href="/scan">
                    <Button color="primary" shape="rounded">
                      {t('home.scanNow')}
                    </Button>
                  </Link>
                }
              />
            ) : list.length === 0 ? (
              <EmptyState title={t('sets.noResults')} />
            ) : (
              <div className="flex flex-col gap-3">
                {list.map((set, i) => (
                  <FadeIn key={set.id} index={i}>
                    <SwipeAction
                      className="overflow-hidden rounded-2xl"
                      rightActions={[
                        {
                          key: 'rename',
                          text: t('common.rename'),
                          color: 'primary',
                          onClick: () => setRenaming(set),
                        },
                        {
                          key: 'delete',
                          text: t('common.delete'),
                          color: 'danger',
                          onClick: () => confirmDelete(set),
                        },
                      ]}
                    >
                      <SetItem set={set} />
                    </SwipeAction>
                  </FadeIn>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <RenameDialog
        initial={renaming?.title}
        visible={!!renaming}
        loading={renameSet.isPending}
        onClose={() => setRenaming(null)}
        onSubmit={(title) =>
          renaming &&
          renameSet.mutate(
            { id: renaming.id, title },
            {
              onSuccess: () => setRenaming(null),
              onError: (e) => Toast.show({ icon: 'fail', content: errorMessage(e, t) }),
            },
          )
        }
      />
    </>
  )
}
