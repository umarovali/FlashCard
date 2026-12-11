'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { ActionSheet, Button, CapsuleTabs, Dialog, Toast } from 'antd-mobile'
import { MoreOutline } from 'antd-mobile-icons'
import { useTranslation } from 'react-i18next'
import { FiPlay } from 'react-icons/fi'
import { useDeleteCard, useDeleteSet, useRenameSet, useSet } from '@/lib/queries'
import { errorMessage } from '@/lib/errors'
import { getSkin } from '@/lib/skins'
import { useSettings } from '@/store/settings'
import { useReveal } from '@/hooks/useReveal'
import WordCard from '@/components/cards/WordCard'
import EditCardPopup from '@/components/cards/EditCardPopup'
import RenameDialog from '@/components/cards/RenameDialog'
import { AiNote, EmptyState, ErrorState, FadeIn, ListSkeleton, PageHeader } from '@/components/shared/ui'
import { PARTS_OF_SPEECH, type Card } from '@/lib/types'

export default function SetPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const { t } = useTranslation()
  const skin = getSkin(useSettings((s) => s.cardSkin))
  const { data: set, isPending, isError, error, refetch } = useSet(id)
  const deleteCard = useDeleteCard(id)
  const deleteSet = useDeleteSet()
  const renameSet = useRenameSet()

  const [filter, setFilter] = useState('all')
  const [menuCard, setMenuCard] = useState<Card | null>(null)
  const [editCard, setEditCard] = useState<Card | null>(null)
  const [setMenu, setSetMenu] = useState(false)
  const [renaming, setRenaming] = useState(false)

  const counts = useMemo(() => {
    const c: Record<string, number> = {}
    set?.cards.forEach((card) => (c[card.partOfSpeech] = (c[card.partOfSpeech] ?? 0) + 1))
    return c
  }, [set])

  const cards = useMemo(() => set?.cards.filter((c) => filter === 'all' || c.partOfSpeech === filter) ?? [], [set, filter])
  const { visible, sentinel, step } = useReveal(cards, 15, filter)
  const fail = (e: unknown) => Toast.show({ icon: 'fail', content: errorMessage(e, t) })

  const confirmDeleteCard = async (card: Card) => {
    const ok = await Dialog.confirm({
      content: t('card.deleteConfirm', { word: card.word }),
      confirmText: <span className="text-danger">{t('common.delete')}</span>,
      cancelText: t('common.cancel'),
    })
    if (ok) deleteCard.mutate(card.id, { onError: fail })
  }

  const confirmDeleteSet = async () => {
    if (!set) return
    const ok = await Dialog.confirm({
      content: t('sets.deleteConfirm', { title: set.title }),
      confirmText: <span className="text-danger">{t('common.delete')}</span>,
      cancelText: t('common.cancel'),
    })
    if (ok)
      deleteSet.mutate(set.id, {
        onSuccess: () => {
          Toast.show({ icon: 'success', content: t('common.deleted') })
          router.replace('/cards')
        },
        onError: fail,
      })
  }

  if (isPending)
    return (
      <>
        <PageHeader title="" back />
        <div className="px-4">
          <ListSkeleton />
        </div>
      </>
    )

  if (isError) {
    const notFound = (error as { response?: { status?: number } })?.response?.status === 404
    return (
      <>
        <PageHeader title="" back />
        {notFound ? <EmptyState title={t('sets.notFound')} /> : <ErrorState onRetry={refetch} />}
      </>
    )
  }

  return (
    <>
      <PageHeader
        title={set.title}
        subtitle={
          t('sets.cardsCount', { count: set.cards.length }) +
          (set.rangeFrom && set.rangeTo ? ` · ${t('sets.range', { from: set.rangeFrom, to: set.rangeTo })}` : '')
        }
        back
        right={
          <button onClick={() => setSetMenu(true)} className="flex h-9 w-9 items-center justify-center rounded-full text-ink active:bg-surface-2">
            <MoreOutline fontSize={22} />
          </button>
        }
      />

      <div className="px-4">
        {set.cards.length > 0 && (
          <Link href={`/learn/${set.id}`}>
            <Button block color="primary" size="large" className="!mb-3 !rounded-xl">
              <span className="inline-flex items-center gap-2">
                <FiPlay /> {t('sets.learn')}
              </span>
            </Button>
          </Link>
        )}

        <CapsuleTabs activeKey={filter} onChange={setFilter} className="-mx-3 mb-2">
          <CapsuleTabs.Tab key="all" title={`${t('common.all')} ${set.cards.length}`} />
          {PARTS_OF_SPEECH.filter((p) => counts[p]).map((p) => (
            <CapsuleTabs.Tab
              key={p}
              title={
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2 w-2 rounded-full" style={{ background: skin.pos[p].dot }} />
                  {t(`pos.${p}`)} {counts[p]}
                </span>
              }
            />
          ))}
        </CapsuleTabs>

        {cards.length === 0 ? (
          <EmptyState title={t('card.empty')} />
        ) : (
          <div className="flex flex-col gap-3">
            {visible.map((card, i) => (
              <FadeIn key={card.id} index={i % step}>
                <WordCard card={card} onMenu={setMenuCard} />
              </FadeIn>
            ))}
            {sentinel}
            {!sentinel && <AiNote className="mt-1" />}
          </div>
        )}
      </div>

      <ActionSheet
        visible={!!menuCard}
        onClose={() => setMenuCard(null)}
        cancelText={t('common.cancel')}
        actions={[
          { key: 'edit', text: t('common.edit'), onClick: () => setEditCard(menuCard) },
          { key: 'delete', text: t('common.delete'), danger: true, onClick: () => menuCard && confirmDeleteCard(menuCard) },
        ]}
        onAction={() => setMenuCard(null)}
      />

      <ActionSheet
        visible={setMenu}
        onClose={() => setSetMenu(false)}
        cancelText={t('common.cancel')}
        actions={[
          { key: 'rename', text: t('common.rename'), onClick: () => setRenaming(true) },
          { key: 'delete', text: t('common.delete'), danger: true, onClick: confirmDeleteSet },
        ]}
        onAction={() => setSetMenu(false)}
      />

      <EditCardPopup card={editCard} setId={id} onClose={() => setEditCard(null)} />

      <RenameDialog
        visible={renaming}
        initial={set.title}
        loading={renameSet.isPending}
        onClose={() => setRenaming(false)}
        onSubmit={(title) =>
          renameSet.mutate(
            { id: set.id, title },
            {
              onSuccess: () => {
                setRenaming(false)
                refetch()
              },
              onError: fail,
            },
          )
        }
      />
    </>
  )
}
