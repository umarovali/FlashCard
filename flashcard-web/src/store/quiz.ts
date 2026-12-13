import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { QuizDirection, QuizMode } from '@/lib/types'

/** Откуда брать слова: отмеченные наборы или диапазон юнитов */
export type QuizSource = 'sets' | 'units'

/** Последние настройки теста — в следующий раз экран открывается с ними */
interface QuizSettingsState {
  mode: QuizMode
  source: QuizSource
  /** null — ещё не выбирали: берём все наборы */
  setIds: string[] | null
  unitFrom: number | null
  unitTo: number | null
  /** Только слова этих тем; пусто — все темы */
  topicIds: string[]
  /** 0 — все слова */
  count: number
  direction: QuizDirection
  update: (patch: Partial<Omit<QuizSettingsState, 'update'>>) => void
}

export const useQuizSettings = create<QuizSettingsState>()(
  persist(
    (set) => ({
      mode: 'test',
      source: 'sets',
      setIds: null,
      unitFrom: null,
      unitTo: null,
      topicIds: [],
      count: 30,
      direction: 'forward',
      update: (patch) => set(patch),
    }),
    {
      name: 'flashcard-quiz',
      version: 1,
      // До 1.2.0 был флаг «Спрашивать в обе стороны»: включённый — это «вперемешку»
      migrate: (persisted, version) => {
        const state = persisted as Partial<QuizSettingsState> & { bothWays?: boolean }
        if (version < 1) {
          const { bothWays, ...rest } = state
          return { ...rest, direction: bothWays ? 'mixed' : 'forward' }
        }
        return state
      },
    },
  ),
)
