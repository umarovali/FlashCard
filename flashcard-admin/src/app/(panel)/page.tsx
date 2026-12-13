'use client'

import { Card, Progress } from 'antd'
import Link from 'next/link'
import { useOverview } from '@/lib/queries'
import { fmtDay, fmtNum, fmtPct, fmtUsd } from '@/lib/format'
import { StatTile, Tiles } from '@/components/StatTile'
import { ChartCard } from '@/components/ChartCard'
import { TimeBars, TimeLines } from '@/components/charts/Charts'
import { PageState, PageTitle } from '@/components/PageState'
import type { DayPoint } from '@/lib/types'

const dayCol = { title: 'День', dataIndex: 'day', render: fmtDay }
const numCol = (title: string, key: keyof DayPoint) => ({
  title,
  dataIndex: key,
  align: 'right' as const,
  render: (v: number) => <span className="tabular">{fmtNum(v)}</span>,
})

export default function OverviewPage() {
  const { data, isLoading, error } = useOverview()
  if (!data) return <PageState loading={isLoading} error={error} />
  const { current: c, previous: p, series } = data
  const empty = (keys: (keyof DayPoint)[]) => !series.some((d) => keys.some((k) => Number(d[k]) > 0))
  const budget = data.scanBudget

  return (
    <div className="space-y-5">
      <PageTitle
        title="Обзор"
        sub={`${fmtDay(data.range.from)} — ${fmtDay(data.range.to)}. Сравнение с ${fmtDay(data.range.prevFrom)} — ${fmtDay(data.range.prevTo)}. Админы в цифры не входят.`}
      />

      <Tiles>
        <StatTile title="Учеников всего" value={data.usersTotal} sub={`+${fmtNum(c.newUsers)} за период`} />
        <StatTile title="Активны сегодня" value={data.dau} hint="Открыли приложение, учили, сканировали или проходили тест сегодня" />
        <StatTile title="Активны за 7 дней" value={data.wau} sub={`${fmtPct(data.wau, data.usersTotal)} от всех учеников`} />
        <StatTile
          title="Активны за 30 дней"
          value={data.mau}
          hint="DAU/MAU — какая доля месячных учеников заходит каждый день. Выше 20% — хорошая привычка"
          sub={`DAU/MAU ${fmtPct(data.dau, data.mau)}`}
        />
      </Tiles>

      <Tiles>
        <StatTile title="Активные за период" value={data.active} previous={data.activePrev} />
        <StatTile title="Новые ученики" value={c.newUsers} previous={p.newUsers} />
        <StatTile
          title="Успешные сканы"
          value={c.scans}
          previous={p.scans}
          sub={
            <Link href="/learning" style={{ color: data.scanFailedToday ? 'var(--critical)' : 'var(--ink-2)' }}>
              Ошибок сегодня: {fmtNum(data.scanFailedToday)} →
            </Link>
          }
        />
        <StatTile title="Карточек создано" value={c.cards} previous={p.cards} />
        <StatTile title="Повторений карточек" value={c.reviews} previous={p.reviews} />
        <StatTile title="Тестов и диктантов" value={c.quizzes} previous={p.quizzes} />
        <StatTile title="Расходы на ИИ" value={c.costUsd} previous={p.costUsd} format={fmtUsd} invert />
        <Card styles={{ body: { padding: 18 } }} className="h-full">
          <div className="text-[13px] text-[var(--ink-2)]">Общий лимит сканов (за всё время)</div>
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

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <ChartCard
          title="Активные ученики"
          hint="За день и за последние 7 дней (скользящее окно)"
          empty={empty(['activeUsers'])}
          chart={
            <TimeLines
              data={series as never}
              series={[
                { key: 'activeUsers', name: 'За день' },
                { key: 'weeklyActive', name: 'За 7 дней' },
              ]}
            />
          }
          rows={series}
          rowKey="day"
          columns={[dayCol, numCol('За день', 'activeUsers'), numCol('За 7 дней', 'weeklyActive'), numCol('Новые', 'newUsers')]}
        />
        <ChartCard
          title="Учеников всего"
          hint="Сколько зарегистрировано к концу каждого дня"
          empty={empty(['usersCumulative'])}
          chart={<TimeLines data={series as never} series={[{ key: 'usersCumulative', name: 'Учеников' }]} />}
          rows={series}
          rowKey="day"
          columns={[dayCol, numCol('Учеников всего', 'usersCumulative'), numCol('Новые за день', 'newUsers')]}
        />
        <ChartCard
          title="Сканы"
          hint="Успешные и неудачные (на фото нет слов, ошибка ИИ и т. п.)"
          empty={empty(['scans', 'scansFailed'])}
          chart={
            <TimeBars
              stacked
              data={series as never}
              series={[
                { key: 'scans', name: 'Успешные' },
                { key: 'scansFailed', name: 'Неудачные' },
              ]}
            />
          }
          rows={series}
          rowKey="day"
          columns={[dayCol, numCol('Успешные', 'scans'), numCol('Неудачные', 'scansFailed'), numCol('Карточек', 'cards')]}
        />
        <ChartCard
          title="Тесты и диктанты"
          empty={empty(['tests', 'dictations'])}
          chart={
            <TimeBars
              stacked
              data={series as never}
              series={[
                { key: 'tests', name: 'Тесты' },
                { key: 'dictations', name: 'Диктанты' },
              ]}
            />
          }
          rows={series}
          rowKey="day"
          columns={[dayCol, numCol('Тесты', 'tests'), numCol('Диктанты', 'dictations')]}
        />
        <ChartCard
          title="Повторения карточек"
          hint="Сколько раз ученики отметили «знаю / не знаю»"
          empty={empty(['reviews'])}
          chart={<TimeBars data={series as never} series={[{ key: 'reviews', name: 'Повторений' }]} />}
          rows={series}
          rowKey="day"
          columns={[dayCol, numCol('Повторений', 'reviews')]}
        />
        <ChartCard
          title="Расходы на ИИ"
          empty={empty(['costUsd'])}
          chart={<TimeBars data={series as never} series={[{ key: 'costUsd', name: 'Расходы' }]} format={fmtUsd} />}
          rows={series}
          rowKey="day"
          columns={[
            dayCol,
            { title: 'Расходы', dataIndex: 'costUsd', align: 'right', render: (v: number) => <span className="tabular">{fmtUsd(v)}</span> },
          ]}
        />
      </div>
    </div>
  )
}
