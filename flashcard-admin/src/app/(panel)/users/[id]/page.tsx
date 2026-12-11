'use client'

import { use } from 'react'
import Link from 'next/link'
import { Card, Descriptions, Tag, Timeline } from 'antd'
import { ArrowLeftOutlined } from '@ant-design/icons'
import { useUser } from '@/lib/queries'
import { fmtAgo, fmtDate, fmtDay, fmtNum, fmtPct, fmtUsd } from '@/lib/format'
import { EDIT_FIELDS, EVENT_LABELS, FEATURE_LABELS, QUIZ_MODES, SCAN_ERRORS, valueLabel } from '@/lib/labels'
import { ChartCard } from '@/components/ChartCard'
import { TimeBars } from '@/components/charts/Charts'
import { PageState, PageTitle } from '@/components/PageState'
import { StatTile, Tiles } from '@/components/StatTile'
import type { UserDetail } from '@/lib/types'

type Item = UserDetail['timeline'][number]

/** Одна строка истории ученика по-человечески */
function describe({ type, details }: Item) {
  const d = (details ?? {}) as Record<string, unknown>
  const s = (k: string) => {
    const v = d[k]
    return typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean' ? String(v) : ''
  }
  switch (type) {
    case 'scan':
      return d.status === 'failed'
        ? `Скан не удался: ${SCAN_ERRORS[s('error')] ?? (s('error') || 'ошибка')}`
        : `Скан: ${s('cards')} карточек за ${s('seconds')} с`
    case 'quiz':
      return `${QUIZ_MODES[s('mode')] ?? 'Тест'}: ${s('score')}% (${s('total')} слов)`
    case 'learn':
      return `Учёба: ${s('cards')} карточек, «знаю» — ${s('known')}`
    case 'card_edit': {
      const fields = Array.isArray(d.fields) ? d.fields.map((f) => EDIT_FIELDS[String(f)] ?? String(f)) : []
      return `Правка карточки${fields.length ? `: ${fields.join(', ').toLowerCase()}` : ''}`
    }
    case 'scan_limit_hit':
      return `Лимит сканов (${SCAN_LIMITS[s('code')] ?? s('code')})`
    case 'app_open':
      return `Вход в приложение${d.standalone === true ? ' (с экрана телефона)' : ''}`
    default: {
      const label = EVENT_LABELS[type] ?? FEATURE_LABELS[type] ?? type
      const extra = s('value') || s('outcome') || s('mode')
      return extra ? `${label}: ${valueLabel(extra)}` : label
    }
  }
}

const SCAN_LIMITS: Record<string, string> = {
  SCAN_LIMIT_DAILY: 'на сегодня',
  SCAN_LIMIT_TOTAL: 'личный',
  SCAN_LIMIT_GLOBAL: 'общий',
}

export default function UserPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const { data, isLoading, error } = useUser(id)
  if (!data) return <PageState loading={isLoading} error={error} />
  const activity = data.activity
  const quiet = !activity.some((a) => a.events + a.reviews + a.scans + a.quizzes > 0)

  return (
    <div className="space-y-5">
      <Link href="/users" className="text-[14px]">
        <ArrowLeftOutlined /> Все ученики
      </Link>
      <PageTitle
        title={`${data.firstName} ${data.lastName}`}
        sub={
          <>
            {data.phone} · последний вход: {fmtAgo(data.lastActiveAt)}
            {data.isAdmin && <Tag color="purple" className="!ml-2">админ</Tag>}
          </>
        }
      />

      <Tiles>
        <StatTile title="Дней активен" value={data.activeDays} />
        <StatTile title="Сканов" value={data.scans} />
        <StatTile title="Карточек" value={data.cards} sub={`выучено ${fmtNum(data.known)} (${fmtPct(data.known, data.cards)})`} />
        <StatTile title="Расходы на ИИ" value={data.costUsd} format={fmtUsd} />
      </Tiles>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          <ChartCard
            title="Активность за 60 дней"
            hint="Повторения карточек, сканы и тесты по дням"
            empty={quiet}
            chart={
              <TimeBars
                stacked
                data={activity as never}
                series={[
                  { key: 'reviews', name: 'Повторения' },
                  { key: 'scans', name: 'Сканы' },
                  { key: 'quizzes', name: 'Тесты' },
                ]}
              />
            }
            rows={activity.filter((a) => a.events + a.reviews + a.scans + a.quizzes > 0)}
            rowKey="day"
            columns={[
              { title: 'День', dataIndex: 'day', render: fmtDay },
              { title: 'Действий', dataIndex: 'events', align: 'right' },
              { title: 'Повторения', dataIndex: 'reviews', align: 'right' },
              { title: 'Сканы', dataIndex: 'scans', align: 'right' },
              { title: 'Тесты', dataIndex: 'quizzes', align: 'right' },
            ]}
          />
        </div>
        <Card title="Профиль">
          <Descriptions
            column={1}
            size="small"
            items={[
              { label: 'Регистрация', children: fmtDate(data.createdAt) },
              { label: 'Код приглашения', children: data.inviteCode ?? '—' },
              { label: 'Устройство', children: data.os ? `${valueLabel(data.os)} · ${valueLabel(data.browser ?? '?')}` : '—' },
              { label: 'Установлено на экран', children: data.standalone ? 'Да' : 'Нет' },
              { label: 'Повторений', children: fmtNum(data.reviews) },
              { label: 'Тестов и диктантов', children: fmtNum(data.quizzes) },
            ]}
          />
        </Card>
      </div>

      <Card title="История действий" extra={<span className="text-[13px] text-[var(--ink-2)]">последние 150</span>}>
        {data.timeline.length === 0 ? (
          <div className="py-6 text-center text-[var(--ink-2)]">Пока нет действий</div>
        ) : (
          <Timeline
            items={data.timeline.map((t, i) => ({
              key: i,
              color: t.type === 'scan' && (t.details as { status?: string } | null)?.status === 'failed' ? 'red' : 'blue',
              content: (
                <div>
                  <div>{describe(t)}</div>
                  <div className="text-[12px] text-[var(--ink-2)]">{fmtDate(t.at)}</div>
                </div>
              ),
            }))}
          />
        )}
      </Card>
    </div>
  )
}
