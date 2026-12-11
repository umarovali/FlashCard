'use client'

import { useRouter } from 'next/navigation'
import { create } from 'zustand'

/**
 * Стек адресов внутри приложения — чтобы «назад» знала, куда реально вернёт браузер.
 * Без него было так: тест → результат → «К тестам» → «назад» открывала результат снова.
 */
interface NavState {
  stack: string[]
  /** Следующий переход заменяет текущую запись (router.replace), а не добавляет новую */
  replacing: boolean
  /** Браузер ходит по истории (кнопка/жест «назад» или router.back) — событие popstate */
  popping: boolean
  visit: (path: string) => void
}

export const useNav = create<NavState>()((set) => ({
  stack: [],
  replacing: false,
  popping: false,
  visit: (path) =>
    set(({ stack, replacing, popping }) => {
      const reset = { replacing: false, popping: false }
      if (stack.at(-1) === path) return reset
      if (popping && stack.at(-2) === path) return { ...reset, stack: stack.slice(0, -1) }
      if (replacing) return { ...reset, stack: [...stack.slice(0, -1), path] }
      return { ...reset, stack: [...stack, path] }
    }),
}))

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => useNav.setState({ popping: true }))
}

/** Переходы без лишних записей в истории */
export function useNavigate() {
  const router = useRouter()
  /** Заменить текущий экран: новая попытка теста, выход из теста */
  const replace = (href: string) => {
    useNav.setState({ replacing: true })
    router.replace(href)
  }
  /** «Назад» к родительскому экрану: шаг назад, если он ведёт туда, иначе замена */
  const up = (href: string) => {
    const path = href.split('?')[0]
    if (useNav.getState().stack.at(-2) === path) router.back()
    else replace(href)
  }
  return { replace, up }
}
