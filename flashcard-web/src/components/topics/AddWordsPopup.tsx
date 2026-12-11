'use client'

import { useDeferredValue, useMemo, useState } from 'react'
import { Button, Checkbox, Popup, SearchBar, Toast } from 'antd-mobile'
import { useTranslation } from 'react-i18next'
import { useAddTopicCards, useLibraryCards } from '@/lib/queries'
import { errorMessage } from '@/lib/errors'
import { posStyle } from '@/lib/pos'
import { useSettings } from '@/store/settings'
import { ListSkeleton } from '@/components/shared/ui'
import type { Topic } from '@/lib/types'

/** Отметить слова из всех наборов и добавить их в тему */
export default function AddWordsPopup({ topic, title, visible, onClose }: { topic: Topic; title: string; visible: boolean; onClose: () => void }) {
  return (
    <Popup visible={visible} onMaskClick={onClose} onClose={onClose} destroyOnClose bodyClassName="!rounded-t-3xl !bg-surface h-[85dvh] flex flex-col">
      <AddWords topic={topic} title={title} onClose={onClose} />
    </Popup>
  )
}

function AddWords({ topic, title, onClose }: { topic: Topic; title: string; onClose: () => void }) {
  const { t } = useTranslation()
  const lang = useSettings((s) => s.translationLang)
  const { data: cards, isPending } = useLibraryCards()
  const add = useAddTopicCards()
  const [query, setQuery] = useState('')
  const [picked, setPicked] = useState<string[]>([])
  const q = useDeferredValue(query.trim().toLowerCase())

  // Слова, которых ещё нет в теме; одинаковые слова из разных наборов — оба (это разные карточки)
  const available = useMemo(() => (cards ?? []).filter((c) => !c.topicIds.includes(topic.id)), [cards, topic.id])
  const list = available.filter(
    (c) => !q || c.word.toLowerCase().includes(q) || (c.translation[lang] ?? c.translation.ru).toLowerCase().includes(q),
  )
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  const submit = () =>
    add.mutate(
      { id: topic.id, cardIds: picked },
      {
        onSuccess: ({ added }) => {
          Toast.show({ icon: 'success', content: t('topic.added', { count: added }) })
          onClose()
        },
        onError: (e) => Toast.show({ icon: 'fail', content: errorMessage(e, t) }),
      },
    )

  return (
    <>
      <div className="px-4 pb-2 pt-5">
        <p className="text-center font-display text-lg font-bold text-ink">{t('topic.addWordsTitle', { name: title })}</p>
        <SearchBar
          placeholder={t('topic.searchWords')}
          value={query}
          onChange={setQuery}
          className="mt-3"
          style={{ '--background': 'var(--surface-2)', '--border-radius': '12px', '--height': '40px' } as React.CSSProperties}
        />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto px-2">
        {isPending ? (
          <div className="px-2">
            <ListSkeleton rows={4} />
          </div>
        ) : available.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted">{t('topic.noWordsToAdd')}</p>
        ) : list.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted">{t('sets.noResults')}</p>
        ) : (
          list.map((card) => (
            <div key={card.id} onClick={() => toggle(card.id)} className="flex cursor-pointer items-center gap-3 rounded-xl px-2 py-2.5 active:bg-surface-2">
              <Checkbox checked={picked.includes(card.id)} onClick={(e) => e.stopPropagation()} onChange={() => toggle(card.id)} />
              <span className={`h-2 w-2 shrink-0 rounded-full ${posStyle(card.partOfSpeech).dot}`} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-semibold text-ink">{card.word}</span>
                <span className="block truncate text-xs text-muted">{card.translation[lang] || card.translation.ru}</span>
              </span>
            </div>
          ))
        )}
      </div>

      <div className="border-t border-line px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-3">
        <Button block color="primary" size="large" className="!rounded-xl" disabled={!picked.length} loading={add.isPending} onClick={submit}>
          {t('topic.addSelected', { count: picked.length })}
        </Button>
      </div>
    </>
  )
}
