'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Button } from 'antd-mobile'
import { useTranslation } from 'react-i18next'
import { FiCheck, FiX } from 'react-icons/fi'
import FlipCard from '@/components/learn/FlipCard'
import RunHeader from './RunHeader'
import type { Card, QuizAnswer } from '@/lib/types'

const variants = {
  enter: { opacity: 0, scale: 0.92, y: 20 },
  center: { opacity: 1, scale: 1, y: 0, x: 0 },
  exit: (d: number) => ({ opacity: 0, x: d * 300, rotate: d * 15, transition: { duration: 0.25 } }),
}

/**
 * Тест «знаю / не знаю» — те же карточки, что в «Учить», но ответы не уходят по одному:
 * весь тест сохраняется в конце одним результатом.
 */
export default function TestRun({
  cards,
  reversed,
  onFinish,
}: {
  cards: Card[]
  reversed: boolean[]
  onFinish: (answers: QuizAnswer[]) => void
}) {
  const { t } = useTranslation()
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [direction, setDirection] = useState(1)
  const [answers, setAnswers] = useState<QuizAnswer[]>([])

  const card = cards[index]

  const answer = (known: boolean) => {
    if (!card) return
    const next = [...answers, { cardId: card.id, reversed: reversed[index], known }]
    setAnswers(next)
    setDirection(known ? 1 : -1)
    setFlipped(false)
    setIndex((i) => i + 1)
    if (next.length === cards.length) onFinish(next)
  }

  return (
    <div className="flex min-h-dvh flex-col px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4">
      <RunHeader index={index} total={cards.length} />

      <div className="relative mt-6 flex flex-1 items-center">
        <AnimatePresence mode="popLayout" custom={direction}>
          {card && (
            <motion.div key={card.id + index} custom={direction} className="w-full" variants={variants} initial="enter" animate="center" exit="exit">
              <FlipCard
                card={card}
                flipped={flipped}
                reversed={reversed[index]}
                onFlip={() => setFlipped((f) => !f)}
                onAnswer={answer}
              />
            </motion.div>
          )}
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
