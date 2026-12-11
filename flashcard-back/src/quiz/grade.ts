import type { Verdict } from '../ai/ai.service'

/** Сколько баллов даёт вердикт: опечатка — половина */
export const VERDICT_POINTS: Record<Verdict, number> = { correct: 1, typo: 0.5, wrong: 0 }

/** Итог в процентах по списку вердиктов */
export const scorePercent = (verdicts: Verdict[]) =>
  verdicts.length
    ? Math.round((verdicts.reduce((sum, v) => sum + VERDICT_POINTS[v], 0) / verdicts.length) * 100)
    : 0

/**
 * Приводим ответ к одному виду: регистр, ё/е, кыргызские ң ө ү (их нет на многих клавиатурах),
 * разные апострофы узбекской латиницы (o‘, oʻ, o`), знаки препинания и лишние пробелы.
 */
export function normalize(text: string, english = false) {
  let s = text
    .normalize('NFC')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/ң/g, 'н')
    .replace(/ө/g, 'о')
    .replace(/ү/g, 'у')
    .replace(/[‘’ʻʼ`´]/g, "'")
    .replace(/[.,!?;:"«»()[\]{}/\\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
  // В английском артикль и частица to не влияют на ответ: "to go" = "go", "an apple" = "apple"
  if (english) s = s.replace(/^(to|a|an|the) /, '')
  return s
}

/** Варианты правильного ответа: «большой, крупный (о размере)» → большой / крупный / крупный о размере */
export function answerVariants(expected: string, english = false) {
  const variants = new Set<string>()
  for (const part of expected.split(/[,;/]/)) {
    const withoutNotes = part.replace(/\([^)]*\)/g, ' ')
    for (const v of [part, withoutNotes]) {
      const n = normalize(v, english)
      if (n) variants.add(n)
    }
  }
  return [...variants]
}

/** Расстояние Дамерау–Левенштейна (OSA): сколько правок, включая перестановку соседних букв */
export function editDistance(a: string, b: string) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1)
      }
    }
  }
  return d[a.length][b.length]
}

/** Сколько опечаток прощаем: в коротком слове ни одной, иначе одну-две */
const allowedTypos = (length: number) => (length <= 3 ? 0 : length <= 7 ? 1 : 2)

/**
 * Простая проверка без ИИ. null — ответ не совпал ни с одним вариантом карточки:
 * это может быть синоним, его решает модель (или ответ неверный).
 */
export function gradeLocally(answer: string, expected: string, english = false): Verdict | null {
  const whole = normalize(answer, english)
  if (!whole) return 'wrong'
  const variants = answerVariants(expected, english)
  // Ученик мог написать несколько вариантов через запятую — засчитываем лучший
  const parts = [
    whole,
    ...answer
      .split(/[,;/]/)
      .map((p) => normalize(p, english))
      .filter(Boolean),
  ]

  let best: Verdict | null = null
  for (const part of parts) {
    for (const v of variants) {
      if (part === v) return 'correct'
      if (editDistance(part, v) <= allowedTypos(v.length)) best = 'typo'
    }
  }
  return best
}
