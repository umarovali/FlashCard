'use client'

import { useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Button } from 'antd-mobile'
import { useTranslation } from 'react-i18next'
import { FiArrowRight, FiVolume2 } from 'react-icons/fi'
import { getSkin, skinFace } from '@/lib/skins'
import { speak } from '@/lib/speak'
import { useSettings } from '@/store/settings'
import { LangTag } from '@/components/cards/WordCard'
import SkinBackdrop from '@/components/learn/SkinBackdrop'
import PosChip from '@/components/learn/PosChip'
import RunHeader from './RunHeader'
import type { Card, QuizAnswer } from '@/lib/types'

/**
 * Диктант: ученик пишет перевод (или английское слово, если карточка перевёрнута).
 * Правильный ответ не показываем — всё проверяется в конце. Поле ввода одно на весь диктант,
 * чтобы клавиатура на телефоне не закрывалась между словами.
 */
export default function DictationRun({
  cards,
  reversed,
  onFinish,
}: {
  cards: Card[]
  reversed: boolean[]
  onFinish: (answers: QuizAnswer[]) => void
}) {
  const { t } = useTranslation()
  const primary = useSettings((s) => s.translationLang)
  const skin = getSkin(useSettings((s) => s.cardSkin))
  const [index, setIndex] = useState(0)
  const [value, setValue] = useState('')
  const [answers, setAnswers] = useState<QuizAnswer[]>([])
  const input = useRef<HTMLInputElement>(null)

  const card = cards[index]
  const isReversed = reversed[index]

  const submit = (answer: string) => {
    if (!card) return
    const next = [...answers, { cardId: card.id, reversed: isReversed, answer: answer.trim() }]
    setAnswers(next)
    setValue('')
    setIndex((i) => i + 1)
    if (next.length === cards.length) onFinish(next)
    else input.current?.focus()
  }

  if (!card) return null
  const face = skinFace(skin, card.partOfSpeech)
  const lang = card.translation[primary] ? primary : 'ru'

  return (
    <div className="flex min-h-dvh flex-col px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-4">
      <RunHeader index={index} total={cards.length} />

      <div className="relative mt-6">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={card.id + index}
            initial={{ opacity: 0, x: 60, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: -60, scale: 0.96, transition: { duration: 0.2 } }}
            transition={{ type: 'spring', stiffness: 320, damping: 30 }}
            className="relative flex min-h-[220px] flex-col overflow-hidden rounded-3xl p-5 shadow-card"
            style={{ background: face.bg, color: face.fg }}
          >
            <SkinBackdrop skin={skin} />
            <div className="relative flex h-9 items-center justify-between text-xs font-medium">
              <PosChip face={face}>{t(`pos.short.${card.partOfSpeech}`)}</PosChip>
              {/* В перевёрнутой карточке динамик подсказал бы ответ */}
              {!isReversed && (
                <button
                  type="button"
                  onClick={() => speak(card.word)}
                  aria-label={t('card.listen')}
                  className="flex h-9 w-9 items-center justify-center rounded-full active:bg-current/10"
                >
                  <FiVolume2 size={18} />
                </button>
              )}
            </div>
            <div className="relative flex flex-1 flex-col items-center justify-center text-center">
              {isReversed ? (
                <p className="font-display text-[28px] font-bold leading-tight" style={{ color: face.title }}>
                  {card.translation[lang]}
                </p>
              ) : (
                <>
                  <p className="font-display text-[32px] font-bold leading-tight" style={{ color: face.title }}>
                    {card.word}
                  </p>
                  {card.transcription && <p className="mt-1 font-ipa text-base">{card.transcription}</p>}
                </>
              )}
            </div>
            <p className="relative flex items-center justify-center gap-2 text-xs">
              {isReversed ? (
                <>
                  <span className="rounded-md px-1.5 py-0.5 text-[10px] font-bold" style={{ background: face.chip }}>
                    EN
                  </span>
                  {t('quiz.typeEnglish')}
                </>
              ) : (
                <>
                  <LangTag lang={lang} /> {t('quiz.typeTranslation')}
                </>
              )}
            </p>
          </motion.div>
        </AnimatePresence>
      </div>

      <form
        className="mt-5"
        onSubmit={(e) => {
          e.preventDefault()
          submit(value)
        }}
      >
        <div className="glass flex items-center gap-2 rounded-2xl p-1.5 pl-4 focus-within:ring-2 focus-within:ring-brand/50">
          <input
            ref={input}
            autoFocus
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder={t('quiz.placeholder')}
            lang={isReversed ? 'en' : undefined}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="next"
            maxLength={200}
            className="min-w-0 flex-1 bg-transparent py-2.5 text-lg text-ink outline-none placeholder:text-muted"
          />
          <motion.button
            type="submit"
            whileTap={{ scale: 0.9 }}
            disabled={!value.trim()}
            aria-label={t('quiz.next')}
            className="bg-hero flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white transition-opacity disabled:opacity-40"
          >
            <FiArrowRight size={20} />
          </motion.button>
        </div>
      </form>

      <div className="mt-auto pt-6">
        <Button block size="large" fill="outline" className="!rounded-xl" onClick={() => submit('')}>
          {t('quiz.skip')}
        </Button>
      </div>
    </div>
  )
}
