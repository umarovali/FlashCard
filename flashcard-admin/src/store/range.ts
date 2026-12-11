import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** Выбранный период отчётов: preset (7/14/30/90 дней, «всё время») или свои даты */
export type RangePreset = '7' | '14' | '30' | '90' | 'all' | 'custom'

interface RangeState {
  preset: RangePreset
  from?: string
  to?: string
  setPreset: (preset: Exclude<RangePreset, 'custom'>) => void
  setCustom: (from: string, to: string) => void
}

export const useRange = create<RangeState>()(
  persist(
    (set) => ({
      preset: '30',
      setPreset: (preset) => set({ preset, from: undefined, to: undefined }),
      setCustom: (from, to) => set({ preset: 'custom', from, to }),
    }),
    { name: 'flashcard-admin-range' },
  ),
)
