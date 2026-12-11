'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { ActionSheet, Button, Dialog, ProgressBar, Toast } from 'antd-mobile'
import { MoreOutline } from 'antd-mobile-icons'
import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { FiPlay, FiPlus } from 'react-icons/fi'
import { useDeleteTopic, useRemoveTopicCard, useTopic, useUpdateTopic } from '@/lib/queries'
import { errorMessage } from '@/lib/errors'
import { TopicIcon, topicName } from '@/lib/topics'
import { useNavigate } from '@/store/nav'
import WordCard from '@/components/cards/WordCard'
import { useReveal } from '@/hooks/useReveal'
import EditCardPopup from '@/components/cards/EditCardPopup'
import TopicEditor from '@/components/topics/TopicEditor'
import AddWordsPopup from '@/components/topics/AddWordsPopup'
import { EmptyState, ErrorState, FadeIn, ListSkeleton, PageHeader } from '@/components/shared/ui'
import type { Card } from '@/lib/types'

const NO_CARDS: Card[] = []

export default function TopicPage() {
  const { id } = useParams<{ id: string }>()
  const { t } = useTranslation()
  const { up } = useNavigate()
  const { data: topic, isPending, isError, error, refetch } = useTopic(id)
  const update = useUpdateTopic()
  const remove = useDeleteTopic()
  const removeCard = useRemoveTopicCard()

  const [menu, setMenu] = useState(false)
  const [editing, setEditing] = useState(false)
  const [adding, setAdding] = useState(false)
  const [menuCard, setMenuCard] = useState<Card | null>(null)
  const [editCard, setEditCard] = useState<Card | null>(null)
  const fail = (e: unknown) => Toast.show({ icon: 'fail', content: errorMessage(e, t) })
  const { visible, sentinel, step } = useReveal(topic?.cards ?? NO_CARDS, 15, id)

  if (isPending)
    return (
      <>
        <PageHeader title="" back="/cards" />
        <div className="px-4">
          <ListSkeleton />
        </div>
      </>
    )

  if (isError) {
    const notFound = (error as { response?: { status?: number } })?.response?.status === 404
    return (
      <>
        <PageHeader title="" back="/cards" />
        {notFound ? <EmptyState title={t('topic.notFound')} /> : <ErrorState onRetry={refetch} />}
      </>
    )
  }

  const name = topicName(topic, t)
  const known = topic.cards.filter((c) => c.known).length
  const percent = topic.cards.length ? Math.round((known / topic.cards.length) * 100) : 0
  const isBuiltin = !!topic.key

  const confirmDelete = async () => {
    const ok = await Dialog.confirm({
      content: t('topic.deleteConfirm', { name }),
      confirmText: <span className="text-danger">{t('common.delete')}</span>,
      cancelText: t('common.cancel'),
    })
    if (ok)
      remove.mutate(topic.id, {
        onSuccess: () => {
          Toast.show({ icon: 'success', content: t('common.deleted') })
          up('/cards')
        },
        onError: fail,
      })
  }

  const toggleHidden = () =>
    update.mutate(
      { id: topic.id, hidden: !topic.hidden },
      { onSuccess: () => Toast.show({ icon: 'success', content: t('common.saved') }), onError: fail },
    )

  return (
    <>
      <PageHeader
        title={name}
        subtitle={t('sets.cardsCount', { count: topic.cards.length })}
        back="/cards"
        right={
          <button onClick={() => setMenu(true)} aria-label={t('common.edit')} className="flex h-9 w-9 items-center justify-center rounded-full text-ink active:bg-surface-2">
            <MoreOutline fontSize={22} />
          </button>
        }
      />

      <div className="flex flex-col gap-3 px-4">
        {/* Шапка темы: крупная иконка и общий прогресс */}
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass flex items-center gap-4 rounded-2xl p-4">
          <TopicIcon topic={topic} size={56} />
          <div className="min-w-0 flex-1">
            <p className="text-xs text-muted">{t('sets.progress', { known, total: topic.cards.length })}</p>
            <ProgressBar
              percent={percent}
              className="mt-2"
              style={{ '--track-width': '8px', '--fill-color': 'var(--success)', '--track-color': 'var(--line)' } as React.CSSProperties}
            />
            {topic.hidden && <p className="mt-2 text-xs text-muted">{t('topic.hiddenNote')}</p>}
          </div>
        </motion.div>

        <div className="flex gap-3">
          {topic.cards.length > 0 && (
            <Link href={`/learn/topics/${topic.id}`} className="flex-1">
              <Button block color="primary" size="large" className="!rounded-xl">
                <span className="inline-flex items-center gap-2">
                  <FiPlay /> {t('topic.learn')}
                </span>
              </Button>
            </Link>
          )}
          <Button size="large" fill="outline" className={`!rounded-xl ${topic.cards.length ? '' : 'flex-1'}`} onClick={() => setAdding(true)}>
            <span className="inline-flex items-center gap-2">
              <FiPlus /> {topic.cards.length ? '' : t('topic.addWords')}
            </span>
          </Button>
        </div>

        {topic.cards.length === 0 ? (
          <EmptyState title={t('topic.noCards')} />
        ) : (
          <>
            {visible.map((card, i) => (
              <FadeIn key={card.id} index={i % step}>
                <WordCard card={card} onMenu={setMenuCard} />
              </FadeIn>
            ))}
            {sentinel}
          </>
        )}
      </div>

      <ActionSheet
        visible={menu}
        onClose={() => setMenu(false)}
        cancelText={t('common.cancel')}
        actions={[
          { key: 'add', text: t('topic.addWords'), onClick: () => setAdding(true) },
          ...(isBuiltin
            ? [{ key: 'hide', text: topic.hidden ? t('topic.show') : t('topic.hide'), onClick: toggleHidden }]
            : [
                { key: 'edit', text: t('topic.editTitle'), onClick: () => setEditing(true) },
                { key: 'delete', text: t('common.delete'), danger: true, onClick: confirmDelete },
              ]),
        ]}
        onAction={() => setMenu(false)}
      />

      <ActionSheet
        visible={!!menuCard}
        onClose={() => setMenuCard(null)}
        cancelText={t('common.cancel')}
        actions={[
          { key: 'edit', text: t('common.edit'), onClick: () => setEditCard(menuCard) },
          {
            key: 'remove',
            text: t('topic.removeFromTopic'),
            danger: true,
            onClick: () => menuCard && removeCard.mutate({ id: topic.id, cardId: menuCard.id }, { onError: fail }),
          },
        ]}
        onAction={() => setMenuCard(null)}
      />

      <EditCardPopup card={editCard} setId={editCard?.setId ?? ''} onClose={() => setEditCard(null)} />
      <TopicEditor visible={editing} topic={topic} onClose={() => setEditing(false)} />
      <AddWordsPopup topic={topic} title={name} visible={adding} onClose={() => setAdding(false)} />
    </>
  )
}
