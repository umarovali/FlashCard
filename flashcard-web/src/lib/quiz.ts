import type { QuizCardsParams } from './api'
import type { QuizMode, Verdict } from './types'

/** Всё, что нужно, чтобы начать тест: режим, направление и какие слова взять */
export interface QuizRun extends QuizCardsParams {
  mode: QuizMode
  bothWays: boolean
}

/** Тест описывается адресом: «Пройти ещё раз» и «Повторить ошибки» — это просто новые ссылки */
export function quizRunHref({ mode, bothWays, setIds, topicIds, unitFrom, unitTo, count, cardIds }: QuizRun) {
  const q = new URLSearchParams({ mode, both: bothWays ? '1' : '0' })
  if (cardIds?.length) q.set('ids', cardIds.join(','))
  else {
    if (setIds?.length) q.set('sets', setIds.join(','))
    if (topicIds?.length) q.set('topics', topicIds.join(','))
    if (unitFrom !== undefined) q.set('uf', String(unitFrom))
    if (unitTo !== undefined) q.set('ut', String(unitTo))
    if (count) q.set('count', String(count))
  }
  // Новая случайная выборка даже при том же адресе
  q.set('r', Math.random().toString(36).slice(2, 8))
  return `/learn/quiz/run?${q}`
}

export function parseQuizRun(q: URLSearchParams): QuizRun {
  const list = (key: string) => q.get(key)?.split(',').filter(Boolean) || undefined
  const num = (key: string) => (q.get(key) ? Number(q.get(key)) : undefined)
  return {
    mode: q.get('mode') === 'dictation' ? 'dictation' : 'test',
    bothWays: q.get('both') === '1',
    setIds: list('sets'),
    topicIds: list('topics'),
    cardIds: list('ids'),
    unitFrom: num('uf'),
    unitTo: num('ut'),
    count: num('count'),
  }
}

/** Цвета вердикта — те же переменные, что у частей речи: зелёный, жёлтый, розовый */
export const VERDICT_STYLE: Record<Verdict, { bg: string; fg: string }> = {
  correct: { bg: 'bg-[var(--other-bg)]', fg: 'text-[var(--other-fg)]' },
  typo: { bg: 'bg-[var(--adjective-bg)]', fg: 'text-[var(--adjective-fg)]' },
  wrong: { bg: 'bg-[var(--noun-bg)]', fg: 'text-[var(--noun-fg)]' },
}

/** Цвет итога: от 90% — успех, от 60% — средне, ниже — красный */
export const scoreColor = (score: number) =>
  score >= 90 ? 'var(--success)' : score >= 60 ? '#e09a2b' : 'var(--danger)'

export const scoreTitle = (score: number) => (score >= 90 ? 'quiz.great' : score >= 60 ? 'quiz.good' : 'quiz.bad')
