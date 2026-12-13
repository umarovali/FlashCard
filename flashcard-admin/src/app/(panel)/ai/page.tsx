'use client'

import Link from 'next/link'
import { Card, Progress, Table } from 'antd'
import { useAi } from '@/lib/queries'
import { fmtDay, fmtNum, fmtUsd } from '@/lib/format'
import { AI_KINDS } from '@/lib/labels'
import { ChartCard } from '@/components/ChartCard'
import { TimeBars } from '@/components/charts/Charts'
import { PageState, PageTitle } from '@/components/PageState'
import { StatTile, Tiles } from '@/components/StatTile'

const usd = (v: number) => <span className="tabular">{fmtUsd(v)}</span>

export default function AiPage() {
  const { data, isLoading, error } = useAi()
  if (!data) return <PageState loading={isLoading} error={error} />
  const days = data.range.length
  const perDay = days ? data.totalUsd / days : 0
  const budget = data.scanBudget
  const left = Math.max(0, budget.limit - budget.used)

  return (
    <div className="space-y-5">
      <PageTitle
        title="Расходы на ИИ"
        sub="Деньги со счёта Claude Console. Здесь учтены все запросы, в том числе ваши (админов)"
      />
      <Tiles>
        <StatTile title="Потрачено за период" value={data.totalUsd} format={fmtUsd} sub={`≈ ${fmtUsd(perDay)} в день`} />
        <StatTile
          title="Один скан в среднем"
          value={data.avgScanUsd}
          format={(v) => (v ? fmtUsd(v) : '—')}
          sub={data.avgScanUsd ? undefined : 'появится после первых сканов'}
        />
        <StatTile
          title="Нужно на оставшиеся сканы"
          value={left * data.avgScanUsd}
          format={(v) => (data.avgScanUsd && budget.limit ? fmtUsd(v) : '—')}
          hint="Сколько ещё понадобится денег, если все оставшиеся сканы общего лимита будут использованы"
          sub={budget.limit ? `${fmtNum(left)} сканов осталось` : 'лимит не задан'}
        />
        <Card styles={{ body: { padding: 18 } }} className="h-full">
          <div className="text-[13px] text-[var(--ink-2)]">Общий лимит сканов</div>
          <div className="tabular mt-1 text-[28px] leading-tight font-semibold">
            {fmtNum(budget.used)}
            <span className="text-[16px] font-normal text-[var(--ink-2)]"> / {budget.limit ? fmtNum(budget.limit) : '∞'}</span>
          </div>
          {budget.limit > 0 && (
            <Progress
              percent={Math.round((budget.used / budget.limit) * 100)}
              size="small"
              strokeColor={budget.used / budget.limit > 0.85 ? 'var(--critical)' : 'var(--brand)'}
            />
          )}
        </Card>
      </Tiles>

      <ChartCard
        title="Расходы по дням"
        empty={data.totalUsd === 0}
        chart={
          <TimeBars
            stacked
            format={fmtUsd}
            data={data.daily as never}
            series={[
              { key: 'scan', name: AI_KINDS.scan },
              { key: 'grade', name: AI_KINDS.grade },
              { key: 'topics', name: AI_KINDS.topics },
              { key: 'word', name: AI_KINDS.word },
            ]}
          />
        }
        rows={data.daily}
        rowKey="day"
        columns={[
          { title: 'День', dataIndex: 'day', render: fmtDay },
          { title: AI_KINDS.scan, dataIndex: 'scan', align: 'right', render: usd },
          { title: AI_KINDS.grade, dataIndex: 'grade', align: 'right', render: usd },
          { title: AI_KINDS.topics, dataIndex: 'topics', align: 'right', render: usd },
          { title: AI_KINDS.word, dataIndex: 'word', align: 'right', render: usd },
          { title: 'Всего', key: 'sum', align: 'right', render: (_, r) => usd(r.scan + r.grade + r.topics + r.word) },
        ]}
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card title="На что уходят деньги">
          <Table
            size="small"
            pagination={false}
            rowKey="kind"
            dataSource={data.kinds}
            scroll={{ x: true }}
            columns={[
              { title: 'Запрос', dataIndex: 'kind', render: (k: string) => AI_KINDS[k] ?? k },
              { title: 'Запросов', dataIndex: 'requests', align: 'right', render: fmtNum },
              { title: 'Токенов вход / выход', key: 't', align: 'right', render: (_, r) => `${fmtNum(r.inputTokens)} / ${fmtNum(r.outputTokens)}` },
              { title: 'Средний', dataIndex: 'avgCostUsd', align: 'right', render: usd },
              { title: 'Всего', dataIndex: 'costUsd', align: 'right', render: usd },
            ]}
          />
        </Card>
        <Card title="Кто тратит больше всех">
          <Table
            size="small"
            pagination={false}
            rowKey="id"
            dataSource={data.topUsers}
            columns={[
              { title: 'Ученик', dataIndex: 'name', render: (n: string, r) => <Link href={`/users/${r.id}`}>{n}</Link> },
              { title: 'Запросов', dataIndex: 'requests', align: 'right' },
              { title: 'Расходы', dataIndex: 'costUsd', align: 'right', render: usd },
            ]}
          />
        </Card>
      </div>
    </div>
  )
}
