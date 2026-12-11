import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface AuthState {
  token: string | null
  name: string | null
  setAuth: (token: string, name: string) => void
  logout: () => void
}

/** Токен админа — тот же, что выдаёт вход в FlashCard; доступ проверяет сервер (ADMIN_PHONES) */
export const useAuth = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      name: null,
      setAuth: (token, name) => set({ token, name }),
      logout: () => set({ token: null, name: null }),
    }),
    { name: 'flashcard-admin-auth' },
  ),
)
