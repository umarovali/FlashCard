import { useSyncExternalStore } from 'react'
import { useAuth } from '@/store/auth'

/** true, когда токен уже прочитан из localStorage (до этого не знаем, вошёл ли админ) */
export function useHydrated() {
  return useSyncExternalStore(
    (cb) => useAuth.persist.onFinishHydration(cb),
    () => useAuth.persist.hasHydrated(),
    () => false,
  )
}
