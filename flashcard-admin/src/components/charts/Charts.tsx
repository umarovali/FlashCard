'use client'

import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { fmtDay, fmtNum } from '@/lib/format'
import { ChartTooltip } from './ChartTooltip'
import { AXIS, GRID, INK_2, SERIES, SURFACE } from './palette'

export interface Series {
  key: string
  name: string
}

type Row = Record<string, string | number>
const tick = { fill: INK_2, fontSize: 12 }
const legend = (value: string) => <span style={{ color: INK_2, fontSize: 13 }}>{value}</span>

/** Линии по дням. Одна ось Y; легенда только если серий ≥ 2 */
export function TimeLines({
  data,
  series,
  height = 260,
  format = fmtNum,
}: {
  data: Row[]
  series: Series[]
  height?: number
  format?: (n: number) => string
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis
          dataKey="day"
          tickFormatter={fmtDay}
          tick={tick}
          stroke={AXIS}
          tickLine={false}
          minTickGap={24}
        />
        <YAxis tick={tick} stroke={AXIS} tickLine={false} axisLine={false} width={48} tickFormatter={format} allowDecimals={false} />
        <Tooltip
          cursor={{ stroke: AXIS, strokeDasharray: '3 3' }}
          content={<ChartTooltip titleFormat={fmtDay} valueFormat={format} />}
        />
        {series.length > 1 && <Legend iconType="plainline" formatter={legend} itemSorter={null} />}
        {series.map((s, i) => (
          <Line
            key={s.key}
            dataKey={s.key}
            name={s.name}
            type="monotone"
            stroke={SERIES[i]}
            strokeWidth={2}
            dot={data.length <= 2 ? { r: 4, fill: SERIES[i], stroke: SURFACE, strokeWidth: 2 } : false}
            activeDot={{ r: 5, stroke: SURFACE, strokeWidth: 2 }}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}

/** Столбцы по дням (одна серия или стопка серий) */
export function TimeBars({
  data,
  series,
  height = 260,
  format = fmtNum,
  stacked = false,
}: {
  data: Row[]
  series: Series[]
  height?: number
  format?: (n: number) => string
  stacked?: boolean
}) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} barCategoryGap="20%">
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey="day" tickFormatter={fmtDay} tick={tick} stroke={AXIS} tickLine={false} minTickGap={24} />
        <YAxis
          tick={tick}
          stroke={AXIS}
          tickLine={false}
          axisLine={false}
          width={56}
          tickFormatter={format}
          allowDecimals={format !== fmtNum}
        />
        <Tooltip
          cursor={{ fill: 'rgba(0,0,0,0.04)' }}
          content={<ChartTooltip titleFormat={fmtDay} valueFormat={format} />}
        />
        {series.length > 1 && <Legend iconType="square" formatter={legend} itemSorter={null} />}
        {series.map((s, i) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            name={s.name}
            fill={SERIES[i]}
            stackId={stacked ? 'a' : undefined}
            stroke={stacked ? SURFACE : undefined}
            strokeWidth={stacked ? 1 : 0}
            radius={!stacked || i === series.length - 1 ? [4, 4, 0, 0] : 0}
            maxBarSize={28}
            isAnimationActive={false}
          />
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Горизонтальные полосы по категориям с подписью значения на конце */
export function CategoryBars({
  data,
  height,
  format = fmtNum,
  label,
  name = 'Значение',
  max,
}: {
  data: { label: string; value: number }[]
  /** Конец шкалы: 100 для процентов, «все ученики» для долей. По умолчанию — наибольшее значение */
  max?: number
  height?: number
  format?: (n: number) => string
  /** Подпись справа от полосы, по умолчанию — само значение */
  label?: (row: { label: string; value: number }) => string
  name?: string
}) {
  const h = height ?? Math.max(120, data.length * 36 + 16)
  const rows = data.map((d) => ({ ...d, text: label ? label(d) : format(d.value) }))
  return (
    <ResponsiveContainer width="100%" height={h}>
      <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 120, bottom: 4, left: 0 }} barCategoryGap={8}>
        <XAxis type="number" hide domain={[0, max ?? 'dataMax']} allowDataOverflow={false} />
        <YAxis
          type="category"
          dataKey="label"
          tick={{ fill: INK_2, fontSize: 13 }}
          width={180}
          tickLine={false}
          axisLine={{ stroke: AXIS }}
        />
        <Tooltip cursor={{ fill: 'rgba(0,0,0,0.04)' }} content={<ChartTooltip valueFormat={format} />} />
        <Bar
          dataKey="value"
          name={name}
          fill={SERIES[0]}
          radius={[0, 4, 4, 0]}
          maxBarSize={22}
          minPointSize={2}
          isAnimationActive={false}
        >
          <LabelList dataKey="text" position="right" style={{ fill: INK_2, fontSize: 12 }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
