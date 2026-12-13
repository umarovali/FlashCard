'use client'

import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FiVolume2, FiMoreHorizontal, FiCheck, FiBookOpen, FiChevronRight } from 'react-icons/fi'
import { getSkin, skinFace } from '@/lib/skins'
import { speak } from '@/lib/speak'
import { useSettings } from '@/store/settings'
import type { Card } from '@/lib/types'
import SkinBackdrop from '@/components/learn/SkinBackdrop'
import PosChip from '@/components/learn/PosChip'
import WordDetailsSheet from './WordDetailsSheet'

/** Карточка из ТЗ: цвет = часть речи (в выбранном дизайне), основной перевод сразу; другие языки, значения и примеры — в «Подробнее» */
export default function WordCard({ card, onMenu }: { card: Card; onMenu?: (card: Card) => void }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const primary = useSettings((s) => s.translationLang)
  const skin = getSkin(useSettings((s) => s.cardSkin))
  const face = skinFace(skin, card.partOfSpeech)

  const mainText = card.translation[primary] || card.translation.ru
  const mainLang = card.translation[primary] ? primary : 'ru'

  return (
    <article className="overflow-hidden glass rounded-2xl">
      <div className="relative overflow-hidden px-4 pb-4 pt-3" style={{ background: face.bg, color: face.fg }}>
        <SkinBackdrop skin={skin} compact />
        <div className="relative flex items-center justify-between text-[11px] font-medium">
          <span className="flex flex-wrap items-center gap-1.5">
            <PosChip face={face}>{t(`pos.short.${card.partOfSpeech}`)}</PosChip>
            {card.unitNumber && <span className="opacity-80">{t('card.unit', { unit: card.unitNumber })}</span>}
            {card.known && (
              <span className="inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5" style={{ background: face.chip }}>
                <FiCheck size={10} /> {t('card.known')}
              </span>
            )}
          </span>
          <span className="flex items-center gap-1">
            <button
              onClick={() => speak(card.word)}
              aria-label={t('card.listen')}
              className="flex h-8 w-8 items-center justify-center rounded-full active:bg-current/10"
            >
              <FiVolume2 size={16} />
            </button>
            {onMenu && (
              <button
                onClick={() => onMenu(card)}
                aria-label={t('common.edit')}
                className="-mr-2 flex h-8 w-8 items-center justify-center rounded-full active:bg-current/10"
              >
                <FiMoreHorizontal size={16} />
              </button>
            )}
          </span>
        </div>
        <p className="relative mt-1 font-display text-xl font-bold leading-tight" style={{ color: face.title }}>
          {card.word}
        </p>
        {card.transcription && <p className="relative mt-0.5 font-ipa text-[13px]">{card.transcription}</p>}
      </div>

      <div className="flex items-center gap-2 border-t border-line bg-surface-2 px-4 py-3">
        <LangTag lang={mainLang} />
        <span className="text-[15px] text-ink">{mainText}</span>
      </div>

      <button
        onClick={() => setOpen(true)}
        className="flex w-full items-center gap-2 border-t border-line px-4 py-2.5 text-xs font-medium text-brand-text active:bg-surface-2"
      >
        <FiBookOpen size={14} />
        <span className="flex-1 text-left">{t('details.open')}</span>
        <FiChevronRight size={14} className="text-muted" />
      </button>
      <WordDetailsSheet card={open ? card : null} onClose={() => setOpen(false)} />
    </article>
  )
}

export function LangTag({ lang }: { lang: string }) {
  return (
    <span className="shrink-0 rounded-md bg-[var(--phrase-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--phrase-fg)]">
      {lang.toUpperCase()}
    </span>
  )
}
