import { useSyncExternalStore } from 'react'

const subscribe = () => () => {}

/** true только на клиенте после гидратации — для данных из localStorage и темы */
export const useMounted = () =>
  useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
