import { Card, Tooltip } from 'antd'
import { ArrowDownOutlined, ArrowUpOutlined, InfoCircleOutlined } from '@ant-design/icons'
import { fmtNum } from '@/lib/format'

/** Плитка с ключевой цифрой и сравнением с прошлым периодом такой же длины */
export function StatTile({
  title,
  value,
  previous,
  format = fmtNum,
  hint,
  sub,
  invert = false,
}: {
  title: string
  value: number
  previous?: number
  format?: (n: number) => string
  hint?: string
  sub?: React.ReactNode
  /** Рост — это плохо (например, расходы) */
  invert?: boolean
}) {
  let delta: React.ReactNode = null
  if (previous !== undefined) {
    if (previous === 0 && value === 0) delta = <span className="text-[var(--ink-2)]">без изменений</span>
    else if (previous === 0) delta = <span className="text-[var(--ink-2)]">раньше было 0</span>
    else {
      const change = (value - previous) / previous
      const up = change >= 0
      const good = invert ? !up : up
      const pct = Math.abs(change * 100)
      delta = (
        <span style={{ color: change === 0 ? 'var(--ink-2)' : good ? 'var(--good-text)' : 'var(--critical)' }}>
          {up ? <ArrowUpOutlined /> : <ArrowDownOutlined />} {pct < 10 ? pct.toFixed(1) : Math.round(pct)}%
          <span className="text-[var(--ink-2)]"> к прошлому периоду ({format(previous)})</span>
        </span>
      )
    }
  }
  return (
    <Card styles={{ body: { padding: 18 } }} className="h-full">
      <div className="flex items-center gap-1.5 text-[13px] text-[var(--ink-2)]">
        {title}
        {hint && (
          <Tooltip title={hint}>
            <InfoCircleOutlined className="text-[12px]" />
          </Tooltip>
        )}
      </div>
      <div className="tabular mt-1 text-[28px] leading-tight font-semibold text-[var(--ink)]">{format(value)}</div>
      {(delta || sub) && <div className="mt-1.5 text-[12px] leading-snug">{delta ?? sub}</div>}
      {delta && sub && <div className="mt-1 text-[12px] text-[var(--ink-2)]">{sub}</div>}
    </Card>
  )
}

/** Сетка плиток */
export function Tiles({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
}
