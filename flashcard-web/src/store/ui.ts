import { create } from 'zustand'

/** «Наборы» или «Темы» на экранах «Карточки» и «Учить» — общий выбор, живёт до перезагрузки */
interface UiState {
  libraryTab: 'sets' | 'topics'
  setLibraryTab: (tab: 'sets' | 'topics') => void
}

export const useUi = create<UiState>()((set) => ({
  libraryTab: 'sets',
  setLibraryTab: (libraryTab) => set({ libraryTab }),
}))
