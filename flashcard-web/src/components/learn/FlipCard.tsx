'use client'

import { useEffect, useState } from 'react'
import { motion, useMotionValue, useTransform, type PanInfo } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { FiBookOpen, FiVolume2 } from 'react-icons/fi'
import { getSkin, skinFace } from '@/lib/skins'
import { preloadSpeech, speak } from '@/lib/speak'
import { useSettings } from '@/store/settings'
import type { Card } from '@/lib/types'
import SkinBackdrop from './SkinBackdrop'
import PosChip from './PosChip'
import WordDetailsSheet from '@/components/cards/WordDetailsSheet'

const SWIPE_THRESHOLD = 110

/**
 * Карточка для повторения: тап — перевернуть, свайп вправо — «знаю», влево — «не знаю».
 * reversed — спрашиваем наоборот: на лицевой стороне перевод, вспомнить надо английское слово.
 * На карточке только выбранный перевод: другие языки отвлекают, они есть в списке слов.
 */
export default function FlipCard({
  card,
  flipped,
  reversed = false,
  onFlip,
  onAnswer,
}: {
  card: Card
  flipped: boolean
  reversed?: boolean
  onFlip: () => void
  onAnswer: (known: boolean) => void
}) {
  const { t } = useTranslation()
  const [details, setDetails] = useState(false)
  const primary = useSettings((s) => s.translationLang)
  const accent = useSettings((s) => s.accent)
  const skin = getSkin(useSettings((s) => s.cardSkin))
  const front = skinFace(skin, card.partOfSpeech, 'front')
  const back = skinFace(skin, card.partOfSpeech, 'back')

  // Звук слова грузим, пока ученик смотрит на карточку — по нажатию динамика он играет сразу
  useEffect(() => preloadSpeech(card.word, accent), [card.word, accent])

  const x = useMotionValue(0)
  const rotate = useTransform(x, [-200, 200], [-12, 12])
  const knowOpacity = useTransform(x, [30, SWIPE_THRESHOLD], [0, 1])
  const dontOpacity = useTransform(x, [-SWIPE_THRESHOLD, -30], [1, 0])

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > SWIPE_THRESHOLD) onAnswer(true)
    else if (info.offset.x < -SWIPE_THRESHOLD) onAnswer(false)
  }

  // Жест нажатия motion висит прямо на элементе и срабатывает раньше stopPropagation в React,
  // поэтому нажатия по кнопкам внутри (динамик) отсекаем здесь — иначе карточка переворачивалась
  const onTap = (e: PointerEvent | MouseEvent | TouchEvent) => {
    if (e.target instanceof Element && e.target.closest('button')) return
    onFlip()
  }

  const mainLang = card.translation[primary] ? primary : 'ru'
  const unit = card.unitNumber && <span className="opacity-80">{t('card.unit', { unit: card.unitNumber })}</span>
  const speakButton = () => <SpeakButton word={card.word} label={t('card.listen')} />

  return (
    <motion.div
      className="relative h-[380px] w-full cursor-grab touch-pan-y select-none [perspective:1200px] active:cursor-grabbing"
      style={{ x, rotate }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.8}
      onDragEnd={onDragEnd}
    >
      <motion.div
        className="relative h-full w-full rounded-3xl outline-none [transform-style:preserve-3d] focus-visible:ring-2 focus-visible:ring-brand/60"
        animate={{ rotateY: flipped ? 180 : 0 }}
        transition={{ type: 'spring', stiffness: 260, damping: 26 }}
        onTap={onTap}
      >
        {/* Лицевая сторона: вопрос */}
        <div
          className="backface-hidden absolute inset-0 flex flex-col overflow-hidden rounded-3xl p-5 shadow-card"
          style={{ background: front.bg, color: front.fg }}
        >
          <SkinBackdrop skin={skin} />
          <div className="relative flex flex-1 flex-col">
            {/* Сверху — что нужно сделать. В перевёрнутой карточке динамика нет: он подсказал бы ответ */}
            <div className="flex h-9 items-center justify-between gap-2">
              <span className="rounded-full px-3 py-1 text-xs font-semibold" style={{ background: front.chip }}>
                {reversed ? t('learn.sayInEnglish') : t('learn.recallTranslation')}
              </span>
              {!reversed && speakButton()}
            </div>
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              {reversed ? (
                <p className="font-display text-[28px] font-bold leading-tight" style={{ color: front.title }}>
                  {card.translation[mainLang]}
                </p>
              ) : (
                <>
                  <p className="font-display text-[32px] font-bold leading-tight" style={{ color: front.title }}>
                    {card.word}
                  </p>
                  {card.transcription && <p className="mt-2 font-ipa text-base">{card.transcription}</p>}
                </>
              )}
              <div className="mt-4 flex items-center gap-2 text-xs font-medium">
                <PosChip face={front}>{t(`pos.short.${card.partOfSpeech}`)}</PosChip>
                {unit}
              </div>
            </div>
            <p className="text-center text-xs opacity-70">{t('learn.tapToFlip')}</p>
          </div>
        </div>

        {/* Обратная сторона: ответ */}
        <div
          className="backface-hidden absolute inset-0 flex flex-col overflow-hidden rounded-3xl p-5 shadow-card [transform:rotateY(180deg)]"
          style={{ background: back.bg, color: back.fg, border: back.border }}
        >
          {back.decorated && <SkinBackdrop skin={skin} />}
          <div className="relative flex flex-1 flex-col">
            <div className="flex items-center justify-between text-xs font-medium">
              <PosChip face={back}>{t(`pos.${card.partOfSpeech}`)}</PosChip>
              {speakButton()}
            </div>
            <div className="flex flex-1 flex-col items-center justify-center text-center">
              {reversed ? (
                <>
                  <p className="font-display text-base">{card.translation[mainLang]}</p>
                  <p className="mt-2 font-display text-[30px] font-bold leading-tight" style={{ color: back.title }}>
                    {card.word}
                  </p>
                  {card.transcription && <p className="mt-1 font-ipa text-base">{card.transcription}</p>}
                </>
              ) : (
                <>
                  <p className="font-display text-base">{card.word}</p>
                  <p className="mt-2 font-display text-2xl font-bold" style={{ color: back.title }}>
                    {card.translation[mainLang]}
                  </p>
                </>
              )}
            </div>
            {/* Все значения и примеры — только на обороте: на лицевой стороне это подсказка */}
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => {
                e.stopPropagation()
                setDetails(true)
              }}
              className="mx-auto flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold active:scale-95"
              style={{ background: back.chip, color: back.fg }}
            >
              <FiBookOpen size={15} /> {t('details.open')}
            </button>
          </div>
        </div>
      </motion.div>

      <WordDetailsSheet card={details ? card : null} onClose={() => setDetails(false)} />

      {/* Подсказки при свайпе */}
      <motion.span
        style={{ opacity: knowOpacity }}
        className="pointer-events-none absolute left-5 top-5 rotate-[-12deg] rounded-lg border-2 border-success px-3 py-1 font-bold text-success"
      >
        {t('learn.know')}
      </motion.span>
      <motion.span
        style={{ opacity: dontOpacity }}
        className="pointer-events-none absolute right-5 top-5 rotate-[12deg] rounded-lg border-2 border-danger px-3 py-1 font-bold text-danger"
      >
        {t('learn.dontKnow')}
      </motion.span>
    </motion.div>
  )
}

function SpeakButton({ word, label }: { word: string; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={(e) => {
        e.stopPropagation()
        speak(word)
      }}
      className="flex h-9 w-9 items-center justify-center rounded-full active:bg-current/10"
    >
      <FiVolume2 size={18} />
    </button>
  )
}
