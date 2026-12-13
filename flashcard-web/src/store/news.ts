import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** До какой версии ученик уже видел «Что нового» — окно показывается один раз на обновление */
interface NewsState {
  seenVersion: string | null
  markSeen: (version: string) => void
}

export const useNews = create<NewsState>()(
  persist(
    (set) => ({
      seenVersion: null,
      markSeen: (seenVersion) => set({ seenVersion }),
    }),
    { name: 'flashcard-news' },
  ),
)
