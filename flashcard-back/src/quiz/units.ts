/** Юнит карточки как диапазон: "3" → 3–3, "42-46" → 42–46, "Unit 5" → 5–5; без цифр — null */
export function parseUnit(unit: string | null | undefined): { from: number; to: number } | null {
  const numbers = unit?.match(/\d+/g)?.map(Number)
  if (!numbers?.length) return null
  const from = Math.min(...numbers)
  const to = Math.max(...numbers)
  return { from, to }
}

/** Карточка попадает в выборку, если её юнит пересекается с выбранным диапазоном */
export function unitInRange(
  unit: string | null | undefined,
  from = 0,
  to = Number.MAX_SAFE_INTEGER,
) {
  const range = parseUnit(unit)
  return !!range && range.from <= to && range.to >= from
}
