'use client'

import { useEffect, useState } from 'react'
import { DotLoading } from 'antd-mobile'

/**
 * Длинный список показываем частями, как лента в YouTube: сначала step элементов, следующие — когда
 * ученик долистал почти до конца. Данные уже есть, а дорого рисовать сами карточки (узоры, анимации).
 * resetKey — например, фильтр: при его смене снова начинаем с первой порции.
 */
export function useReveal<T>(items: T[], step = 15, resetKey: unknown = null) {
  const [state, setState] = useState({ key: resetKey, count: step })
  // Сменился фильтр — начинаем сначала (обновление состояния прямо при рендере, без лишнего кадра)
  if (state.key !== resetKey) setState({ key: resetKey, count: step })
  const count = state.key === resetKey ? state.count : step
  const hasMore = count < items.length

  // Метка в конце списка. Ref-колбэк, а не useRef: метка появляется позже (после загрузки данных)
  const [node, setNode] = useState<HTMLDivElement | null>(null)
  const [inView, setInView] = useState(false)
  useEffect(() => {
    if (!node) return
    // Начинаем дорисовывать заранее, примерно за экран до конца
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { rootMargin: '0px 0px 600px 0px' })
    observer.observe(node)
    return () => observer.disconnect()
  }, [node])

  const reachedEnd = inView && node !== null
  useEffect(() => {
    if (!reachedEnd || !hasMore) return
    // Небольшая пауза: новая порция не дёргает прокрутку и видно, что идёт загрузка
    const timer = setTimeout(() => setState((s) => ({ ...s, count: s.count + step })), 250)
    return () => clearTimeout(timer)
  }, [reachedEnd, hasMore, count, step])

  const sentinel = hasMore ? (
    <div ref={setNode} className="flex justify-center py-5 text-2xl text-brand-text">
      <DotLoading color="currentColor" />
    </div>
  ) : null

  return { visible: items.slice(0, count), sentinel, step }
}
