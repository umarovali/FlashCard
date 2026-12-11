import type { PartOfSpeech } from './types'

/** Цвет карточки = часть речи (ТЗ). Классы написаны целиком, чтобы Tailwind их увидел. */
export const POS_STYLE: Record<PartOfSpeech, { bg: string; fg: string; title: string; dot: string }> = {
  noun: {
    bg: 'bg-[var(--noun-bg)]',
    fg: 'text-[var(--noun-fg)]',
    title: 'text-[var(--noun-title)]',
    dot: 'bg-[var(--noun-fg)]',
  },
  verb: {
    bg: 'bg-[var(--verb-bg)]',
    fg: 'text-[var(--verb-fg)]',
    title: 'text-[var(--verb-title)]',
    dot: 'bg-[var(--verb-fg)]',
  },
  adjective: {
    bg: 'bg-[var(--adjective-bg)]',
    fg: 'text-[var(--adjective-fg)]',
    title: 'text-[var(--adjective-title)]',
    dot: 'bg-[var(--adjective-fg)]',
  },
  phrase: {
    bg: 'bg-[var(--phrase-bg)]',
    fg: 'text-[var(--phrase-fg)]',
    title: 'text-[var(--phrase-title)]',
    dot: 'bg-[var(--phrase-fg)]',
  },
  other: {
    bg: 'bg-[var(--other-bg)]',
    fg: 'text-[var(--other-fg)]',
    title: 'text-[var(--other-title)]',
    dot: 'bg-[var(--other-fg)]',
  },
}

export const posStyle = (pos: string) => POS_STYLE[pos as PartOfSpeech] ?? POS_STYLE.other
