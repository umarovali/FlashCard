'use client'

import { useState } from 'react'
import { Card, Empty, Segmented, Table } from 'antd'
import type { ColumnsType } from 'antd/es/table'

/**
 * Карточка с графиком и переключателем «График / Таблица».
 * Таблица — обязательная запасная форма: точные числа и доступность без цвета.
 */
export function ChartCard<T extends object>({
  title,
  hint,
  chart,
  columns,
  rows,
  rowKey,
  empty,
  extra,
}: {
  title: string
  hint?: React.ReactNode
  chart: React.ReactNode
  columns: ColumnsType<T>
  rows: T[]
  rowKey: keyof T & string
  /** Нет данных — показать заглушку вместо графика */
  empty?: boolean
  extra?: React.ReactNode
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart')
  return (
    <Card
      title={
        <div className="py-1">
          <div className="text-[15px] font-semibold text-[var(--ink)]">{title}</div>
          {hint && <div className="mt-0.5 text-[13px] font-normal whitespace-normal text-[var(--ink-2)]">{hint}</div>}
        </div>
      }
      extra={
        <div className="flex items-center gap-2">
          {extra}
          <Segmented
            size="small"
            value={view}
            onChange={(v) => setView(v as 'chart' | 'table')}
            options={[
              { label: 'График', value: 'chart' },
              { label: 'Таблица', value: 'table' },
            ]}
          />
        </div>
      }
      styles={{ body: { paddingTop: 12 } }}
      className="min-w-0"
    >
      {empty ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Пока нет данных за этот период" />
      ) : view === 'chart' ? (
        chart
      ) : (
        <Table<T>
          size="small"
          columns={columns}
          dataSource={rows}
          rowKey={rowKey}
          pagination={rows.length > 15 ? { pageSize: 15, showSizeChanger: false } : false}
          scroll={{ x: true }}
        />
      )}
    </Card>
  )
}
