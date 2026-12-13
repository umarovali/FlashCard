import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Lang, QuizDirection } from '@/lib/types'
import type { SkinId } from '@/lib/skins'

export type Accent = 'en-GB' | 'en-US'

interface SettingsState {
  /** Какой перевод показывать на карточке сразу (остальные — в «Подробнее») */
  translationLang: Lang
  /** В режиме «Учить» показывать только невыученные карточки */
  learnOnlyUnknown: boolean
  /** В режиме «Учить»: слово → перевод, вперемешку или перевод → слово */
  learnDirection: QuizDirection
  /** Озвучка слов: британский или американский голос */
  accent: Accent
  /** Дизайн карточек в «Учить» и диктанте */
  cardSkin: SkinId
  setTranslationLang: (lang: Lang) => void
  setLearnOnlyUnknown: (value: boolean) => void
  setLearnDirection: (value: QuizDirection) => void
  setAccent: (accent: Accent) => void
  setCardSkin: (skin: SkinId) => void
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      translationLang: 'ru',
      learnOnlyUnknown: true,
      learnDirection: 'forward',
      accent: 'en-GB',
      cardSkin: 'classic',
      setTranslationLang: (translationLang) => set({ translationLang }),
      setLearnOnlyUnknown: (learnOnlyUnknown) => set({ learnOnlyUnknown }),
      setLearnDirection: (learnDirection) => set({ learnDirection }),
      setAccent: (accent) => set({ accent }),
      setCardSkin: (cardSkin) => set({ cardSkin }),
    }),
    {
      name: 'flashcard-settings',
      version: 1,
      // До 1.2.0 был флаг «Спрашивать в обе стороны»: включённый — это «вперемешку»
      migrate: (persisted, version) => {
        const state = persisted as Partial<SettingsState> & { learnBothWays?: boolean }
        if (version < 1) {
          const { learnBothWays, ...rest } = state
          return { ...rest, learnDirection: learnBothWays ? 'mixed' : 'forward' }
        }
        return state
      },
    },
  ),
)
