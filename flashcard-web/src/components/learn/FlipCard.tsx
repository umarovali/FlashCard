'use client'

import { useEffect } from 'react'
import { motion, useMotionValue, useTransform, type PanInfo } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { FiVolume2 } from 'react-icons/fi'
import { getSkin, skinFace } from '@/lib/skins'
import { preloadSpeech, speak } from '@/lib/speak'
import { useSettings } from '@/store/settings'
import { LangTag } from '@/components/cards/WordCard'
import { LANGS, type Card } from '@/lib/types'
import SkinBackdrop from './SkinBackdrop'
import PosChip from './PosChip'

const SWIPE_THRESHOLD = 110

/**
 * Карточка для повторения: тап — перевернуть, свайп вправо — «знаю», влево — «не знаю».
 * reversed — спрашиваем наоборот: на лицевой стороне перевод, вспомнить надо английское слово.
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
  // Где на карточке перевод — под ним два других языка. Где английское слово — их нет
  const others = LANGS.filter((l) => l !== mainLang && card.translation[l])
  const otherTranslations = (className: string, color: string) =>
    others.length > 0 && (
      <div className={`flex flex-col items-center ${className}`} style={{ color }}>
        {others.map((l) => (
          <p key={l} className="flex items-center gap-2">
            <LangTag lang={l} /> {card.translation[l]}
          </p>
        ))}
      </div>
    )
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
            {reversed ? (
              <>
                {/* Динамик здесь не показываем — он бы сразу подсказал ответ */}
                <div className="flex h-9 items-center gap-2 text-xs font-medium">
                  <LangTag lang={mainLang} />
                  <PosChip face={front}>{t(`pos.short.${card.partOfSpeech}`)}</PosChip>
                  {unit}
                </div>
                <div className="flex flex-1 flex-col items-center justify-center text-center">
                  <p className="font-display text-[28px] font-bold leading-tight" style={{ color: front.title }}>
                    {card.translation[mainLang]}
                  </p>
                  {otherTranslations('mt-3 gap-1 text-sm', front.fg)}
                  <p className="mt-5 text-sm">{t('learn.sayInEnglish')}</p>
                </div>
              </>
            ) : (
              <>
                <div className="flex items-center justify-between gap-2 text-xs font-medium">
                  <div className="flex items-center gap-2">
                    <PosChip face={front}>{t(`pos.short.${card.partOfSpeech}`)}</PosChip>
                    {unit}
                  </div>
                  {speakButton()}
                </div>
                <div className="flex flex-1 flex-col items-center justify-center text-center">
                  <p className="font-display text-[32px] font-bold leading-tight" style={{ color: front.title }}>
                    {card.word}
                  </p>
                  {card.transcription && <p className="mt-2 font-ipa text-base">{card.transcription}</p>}
                </div>
              </>
            )}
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
                  {otherTranslations('mt-5 gap-1.5 text-sm', back.fg)}
                </>
              )}
            </div>
          </div>
        </div>
      </motion.div>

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
