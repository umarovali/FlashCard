'use client'

import type { TooltipContentProps } from 'recharts'

type Formatter = (value: number) => string

/** Подсказка при наведении: заголовок (дата/категория) и значения серий цветом-меткой */
export function ChartTooltip({
  active,
  payload,
  label,
  titleFormat,
  valueFormat = String,
}: Partial<Pick<TooltipContentProps<number, string>, 'active' | 'payload' | 'label'>> & {
  titleFormat?: (label: string) => string
  valueFormat?: Formatter
}) {
  if (!active || !payload?.length) return null
  const title = titleFormat ? titleFormat(String(label)) : String(label)
  return (
    <div className="rounded-xl border border-[var(--grid)] bg-white px-3 py-2 text-[13px] shadow-lg">
      <div className="mb-1 font-medium text-[var(--ink)]">{title}</div>
      {payload.map((p) => (
        <div key={String(p.dataKey)} className="flex items-center gap-2 text-[var(--ink-2)]">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: p.color }} />
          <span>{p.name}</span>
          <span className="tabular ml-auto pl-4 font-medium text-[var(--ink)]">
            {valueFormat(Number(p.value))}
          </span>
        </div>
      ))}
    </div>
  )
}
