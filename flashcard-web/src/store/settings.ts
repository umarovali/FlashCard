import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Lang } from '@/lib/types'
import type { SkinId } from '@/lib/skins'

export type Accent = 'en-GB' | 'en-US'

interface SettingsState {
  /** Какой перевод показывать на карточке сразу (остальные — в «Подробнее») */
  translationLang: Lang
  /** В режиме «Учить» показывать только невыученные карточки */
  learnOnlyUnknown: boolean
  /** В режиме «Учить» иногда показывать перевод и спрашивать слово на английском */
  learnBothWays: boolean
  /** Озвучка слов: британский или американский голос */
  accent: Accent
  /** Дизайн карточек в «Учить» и диктанте */
  cardSkin: SkinId
  setTranslationLang: (lang: Lang) => void
  setLearnOnlyUnknown: (value: boolean) => void
  setLearnBothWays: (value: boolean) => void
  setAccent: (accent: Accent) => void
  setCardSkin: (skin: SkinId) => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      translationLang: 'ru',
      learnOnlyUnknown: true,
      learnBothWays: false,
      accent: 'en-GB',
      cardSkin: 'classic',
      setTranslationLang: (translationLang) => set({ translationLang }),
      setLearnOnlyUnknown: (learnOnlyUnknown) => set({ learnOnlyUnknown }),
      setLearnBothWays: (learnBothWays) => set({ learnBothWays }),
      setAccent: (accent) => set({ accent }),
      setCardSkin: (cardSkin) => set({ cardSkin }),
    }),
    { name: 'flashcard-settings' },
  ),
)
