import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { QuizMode } from '@/lib/types'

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
  bothWays: boolean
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
      bothWays: false,
      update: (patch) => set(patch),
    }),
    { name: 'flashcard-quiz' },
  ),
)
