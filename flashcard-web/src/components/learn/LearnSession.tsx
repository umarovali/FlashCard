'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { Button, ProgressBar } from 'antd-mobile'
import { CloseOutline } from 'antd-mobile-icons'
import { useTranslation } from 'react-i18next'
import { FiCheck, FiX } from 'react-icons/fi'
import { useInvalidateLibrary, useReview } from '@/lib/queries'
import { useSettings } from '@/store/settings'
import { shuffle } from '@/lib/format'
import { pickReversed } from '@/lib/quiz'
import FlipCard from '@/components/learn/FlipCard'
import { EmptyState } from '@/components/shared/ui'
import type { Card } from '@/lib/types'

const variants = {
  enter: { opacity: 0, scale: 0.92, y: 20 },
  center: { opacity: 1, scale: 1, y: 0, x: 0 },
  exit: (d: number) => ({ opacity: 0, x: d * 300, rotate: d * 15, transition: { duration: 0.25 } }),
}

/**
 * Сессия «Учить»: карточки по одной, «знаю / не знаю», в конце итог.
 * backHref — куда вернуться: к наборам или к темам.
 */
export default function LearnSession({ cards, backHref = '/learn' }: { cards: Card[]; backHref?: string }) {
  const router = useRouter()
  const { t } = useTranslation()
  const review = useReview()
  const invalidate = useInvalidateLibrary()
  const onlyUnknown = useSettings((s) => s.learnOnlyUnknown)
  const learnDirection = useSettings((s) => s.learnDirection)

  // Направление выбираем один раз на старте: при перерисовке карточка не должна «перескакивать»
  const makeDeck = (next: Card[]) => {
    const deck = shuffle(next)
    return { deck, reversed: pickReversed(learnDirection, deck.length) }
  }

  const [state, setState] = useState(() => {
    const unknown = cards.filter((c) => !c.known)
    const useUnknown = onlyUnknown && unknown.length > 0
    return {
      ...makeDeck(useUnknown ? unknown : cards),
      note: onlyUnknown && unknown.length === 0 && cards.length > 0,
    }
  })
  const { deck, reversed, note } = state
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [direction, setDirection] = useState(1)
  const [results, setResults] = useState<{ known: Card[]; unknown: Card[] }>({ known: [], unknown: [] })

  const finished = deck.length > 0 && index >= deck.length

  // В конце сессии обновляем статистику и прогресс наборов
  useEffect(() => {
    if (finished) invalidate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished])

  const answer = (known: boolean) => {
    const card = deck[index]
    if (!card) return
    review.mutate({ card, known })
    setResults((r) => (known ? { ...r, known: [...r.known, card] } : { ...r, unknown: [...r.unknown, card] }))
    setDirection(known ? 1 : -1)
    setFlipped(false)
    setIndex((i) => i + 1)
  }

  const restart = (next: Card[]) => {
    setState({ ...makeDeck(next), note: false })
    setIndex(0)
    setFlipped(false)
    setResults({ known: [], unknown: [] })
  }

  const close = () => router.push(backHref)

  if (deck.length === 0)
    return (
      <div className="pt-20">
        <EmptyState
          title={t('learn.empty')}
          action={
            <Button color="primary" onClick={close}>
              {t('learn.toSets')}
            </Button>
          }
        />
      </div>
    )

  if (finished) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
        <motion.div initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-6xl">
          🎉
        </motion.div>
        <h1 className="mt-4 font-display text-2xl font-bold text-ink">{t('learn.finished')}</h1>
        <div className="mt-6 grid w-full max-w-xs grid-cols-2 gap-3">
          <div className="rounded-2xl bg-[var(--other-bg)] p-4">
            <p className="font-display text-3xl font-bold text-[var(--other-fg)]">{results.known.length}</p>
            <p className="text-xs text-[var(--other-fg)]">{t('learn.resultKnown')}</p>
          </div>
          <div className="rounded-2xl bg-[var(--noun-bg)] p-4">
            <p className="font-display text-3xl font-bold text-[var(--noun-fg)]">{results.unknown.length}</p>
            <p className="text-xs text-[var(--noun-fg)]">{t('learn.resultUnknown')}</p>
          </div>
        </div>
        <div className="mt-8 flex w-full max-w-xs flex-col gap-3">
          {results.unknown.length > 0 && (
            <Button block color="primary" size="large" className="!rounded-xl" onClick={() => restart(results.unknown)}>
              {t('learn.repeatUnknown')}
            </Button>
          )}
          <Button block size="large" className="!rounded-xl" onClick={() => restart(deck)}>
            {t('learn.again')}
          </Button>
          <Link href={backHref} className="py-2 text-sm font-medium text-brand-text">
            {t('learn.toSets')}
          </Link>
        </div>
      </div>
    )
  }

  const card = deck[index]

  return (
    <div className="flex min-h-dvh flex-col px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4">
      <div className="flex items-center gap-3">
        <button onClick={close} aria-label={t('common.close')} className="-ml-2 flex h-9 w-9 items-center justify-center rounded-full text-ink active:bg-surface-2">
          <CloseOutline fontSize={22} />
        </button>
        <ProgressBar
          percent={(index / deck.length) * 100}
          className="flex-1"
          style={{ '--track-width': '8px', '--fill-color': 'var(--brand)', '--track-color': 'var(--line)' } as React.CSSProperties}
        />
        <span className="text-sm tabular-nums text-muted">
          {index + 1}/{deck.length}
        </span>
      </div>

      {note && <p className="mt-3 text-center text-xs text-muted">{t('learn.allKnownNote')}</p>}

      <div className="relative mt-6 flex flex-1 items-center">
        <AnimatePresence mode="popLayout" custom={direction}>
          <motion.div
            key={card.id + index}
            custom={direction}
            className="w-full"
            variants={variants}
            initial="enter"
            animate="center"
            exit="exit"
          >
            <FlipCard card={card} flipped={flipped} reversed={reversed[index]} onFlip={() => setFlipped((f) => !f)} onAnswer={answer} />
          </motion.div>
        </AnimatePresence>
      </div>

      <p className="mt-4 text-center text-xs text-muted">{t('learn.swipeHint')}</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Button size="large" className="!rounded-xl !border-danger !text-danger" fill="outline" onClick={() => answer(false)}>
          <span className="inline-flex items-center gap-2">
            <FiX /> {t('learn.dontKnow')}
          </span>
        </Button>
        <Button size="large" className="!rounded-xl" color="success" onClick={() => answer(true)}>
          <span className="inline-flex items-center gap-2">
            <FiCheck /> {t('learn.know')}
          </span>
        </Button>
      </div>
    </div>
  )
}
