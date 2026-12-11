/**
 * Цвета графиков. Порядок категорий фиксирован (проверено валидатором dataviz:
 * различимы при дальтонизме, контраст ниже 3:1 → у каждого графика есть таблица).
 */
export const SERIES = ['#257de0', '#f47230', '#00b894'] as const
export const INK = '#191919'
export const INK_2 = '#666666'
export const GRID = '#e7e7e7'
export const AXIS = '#c2c2c2'
export const SURFACE = '#ffffff'

/** Последовательная шкала одного оттенка (синий): 0 → почти белый, 1 → насыщенный */
export function sequential(t: number) {
  const k = Math.max(0, Math.min(1, t))
  const mix = (a: number, b: number) => Math.round(a + (b - a) * k)
  // #eef5fd → #1a5aa6
  return `rgb(${mix(238, 26)}, ${mix(245, 90)}, ${mix(253, 166)})`
}
