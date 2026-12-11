'use client'

import { Card, Table, Tooltip } from 'antd'
import dayjs from 'dayjs'
import { useFunnel, useRetention } from '@/lib/queries'
import { fmtMinutes, fmtNum, fmtPct } from '@/lib/format'
import { FUNNEL_LABELS } from '@/lib/labels'
import { ChartCard } from '@/components/ChartCard'
import { CategoryBars } from '@/components/charts/Charts'
import { sequential } from '@/components/charts/palette'
import { PageState, PageTitle } from '@/components/PageState'
import { StatTile, Tiles } from '@/components/StatTile'

export default function GrowthPage() {
  const funnel = useFunnel()
  const retention = useRetention()
  if (!funnel.data || !retention.data)
    return <PageState loading={funnel.isLoading || retention.isLoading} error={funnel.error ?? retention.error} />

  const steps = funnel.data.steps
  const registered = steps[0]?.users ?? 0
  const funnelRows = steps.map((s, i) => ({
    key: s.key,
    label: FUNNEL_LABELS[s.key] ?? s.key,
    value: s.users,
    ofAll: fmtPct(s.users, registered),
    ofPrev: i === 0 ? '—' : fmtPct(s.users, steps[i - 1].users),
  }))

  const dayN = retention.data.dayN.map((d) => ({
    ...d,
    label: `День ${d.day}`,
    value: d.eligible ? (d.orLater / d.eligible) * 100 : 0,
  }))
  const cohorts = retention.data.cohorts
  const maxWeeks = Math.max(0, ...cohorts.map((c) => c.weeks.length))

  return (
    <div className="space-y-5">
      <PageTitle
        title="Рост и удержание"
        sub="Доходят ли ученики до главного (скан → учёба → тест) и возвращаются ли они потом"
      />

      <Tiles>
        <StatTile title="Зарегистрировались за период" value={registered} />
        <StatTile
          title="Дошли до скана"
          value={steps[1]?.users ?? 0}
          sub={`${fmtPct(steps[1]?.users ?? 0, registered)} от новых`}
        />
        <StatTile
          title="Вернулись на другой день"
          value={steps[4]?.users ?? 0}
          sub={`${fmtPct(steps[4]?.users ?? 0, registered)} от новых`}
        />
        <StatTile
          title="Время до первого скана"
          value={funnel.data.medianMinutesToFirstScan ?? 0}
          format={() => fmtMinutes(funnel.data.medianMinutesToFirstScan)}
          hint="Медиана: половина учеников сделала первый скан быстрее"
        />
      </Tiles>

      <ChartCard
        title="Воронка новых учеников"
        hint="Только те, кто зарегистрировался в выбранный период. Каждый шаг — сколько из них дошли до него"
        empty={registered === 0}
        chart={<CategoryBars data={funnelRows} max={registered} name="Учеников" label={(r) => `${fmtNum(r.value)} · ${fmtPct(r.value, registered)}`} />}
        rows={funnelRows}
        rowKey="key"
        columns={[
          { title: 'Шаг', dataIndex: 'label' },
          { title: 'Учеников', dataIndex: 'value', align: 'right', render: (v: number) => <span className="tabular">{fmtNum(v)}</span> },
          { title: 'От зарегистрированных', dataIndex: 'ofAll', align: 'right' },
          { title: 'От прошлого шага', dataIndex: 'ofPrev', align: 'right' },
        ]}
      />

      <ChartCard
        title="Возвращаются ли ученики"
        hint="Доля учеников, которые были активны в день N после регистрации или позже. Считаются только те, у кого день N уже наступил"
        empty={!dayN.some((d) => d.eligible > 0)}
        chart={
          <CategoryBars
            data={dayN}
            max={100}
            name="Вернулись"
            format={(v) => `${Math.round(v)}%`}
            label={(r) => {
              const d = dayN.find((x) => x.label === r.label)!
              return d.eligible ? `${Math.round(r.value)}% (${d.orLater} из ${d.eligible})` : 'ещё рано'
            }}
          />
        }
        rows={dayN}
        rowKey="day"
        columns={[
          { title: 'День после регистрации', dataIndex: 'label' },
          { title: 'Можно посчитать', dataIndex: 'eligible', align: 'right' },
          { title: 'Активны именно в этот день', dataIndex: 'exact', align: 'right', render: (v: number, r) => `${v} (${fmtPct(v, r.eligible)})` },
          { title: 'В этот день или позже', dataIndex: 'orLater', align: 'right', render: (v: number, r) => `${v} (${fmtPct(v, r.eligible)})` },
        ]}
      />

      <Card
        title={
          <div className="py-1">
            <div className="text-[15px] font-semibold">Когорты по неделям регистрации</div>
            <div className="mt-0.5 text-[13px] font-normal whitespace-normal text-[var(--ink-2)]">
              Строка — ученики, пришедшие в одну неделю. Клетка — какая доля из них была активна на неделе 0, 1, 2… Чем темнее, тем лучше
            </div>
          </div>
        }
      >
        {cohorts.length === 0 ? (
          <div className="py-6 text-center text-[var(--ink-2)]">Пока нет учеников</div>
        ) : (
          <Table
            size="small"
            pagination={false}
            rowKey="week"
            dataSource={cohorts}
            scroll={{ x: true }}
            columns={[
              { title: 'Неделя', dataIndex: 'week', render: (w: string) => `с ${dayjs(w).format('D MMM')}` },
              { title: 'Учеников', dataIndex: 'size', align: 'right' },
              ...Array.from({ length: maxWeeks }, (_, i) => ({
                title: `Нед. ${i}`,
                key: `w${i}`,
                align: 'center' as const,
                onCell: () => ({ style: { padding: 2 } }),
                render: (_: unknown, c: (typeof cohorts)[number]) => {
                  if (i >= c.weeks.length) return null
                  const share = c.size ? c.weeks[i] / c.size : 0
                  return (
                    <Tooltip title={`${c.weeks[i]} из ${c.size}`}>
                      <div
                        className="tabular rounded-md px-2 py-1.5 text-[12px]"
                        style={{ background: sequential(share), color: share > 0.55 ? '#fff' : 'var(--ink)' }}
                      >
                        {Math.round(share * 100)}%
                      </div>
                    </Tooltip>
                  )
                },
              })),
            ]}
          />
        )}
      </Card>
    </div>
  )
}
