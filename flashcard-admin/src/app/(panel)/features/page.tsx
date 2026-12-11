'use client'

import { useFeatures } from '@/lib/queries'
import { fmtDec, fmtNum, fmtPct } from '@/lib/format'
import { FEATURE_LABELS } from '@/lib/labels'
import { ChartCard } from '@/components/ChartCard'
import { CategoryBars } from '@/components/charts/Charts'
import { PageState, PageTitle } from '@/components/PageState'

const SCREEN_LABELS: Record<string, string> = {
  '/': 'Главная',
  '/scan': 'Сканер',
  '/cards': 'Мои наборы',
  '/cards/:id': 'Набор карточек',
  '/cards/topics/:id': 'Тема',
  '/learn': 'Учить',
  '/learn/:id': 'Учить набор',
  '/learn/topics/:id': 'Учить тему',
  '/learn/quiz': 'Тест / диктант — выбор',
  '/learn/quiz/run': 'Тест / диктант',
  '/learn/quiz/results/:id': 'Результат теста',
  '/profile': 'Профиль',
  '/profile/about': 'О приложении',
  '/profile/faq': 'Вопросы и ответы',
  '/profile/feedback': 'Обратная связь',
  '/login': 'Вход',
}

export default function FeaturesPage() {
  const { data, isLoading, error } = useFeatures()
  if (!data) return <PageState loading={isLoading} error={error} />
  const active = data.activeUsers
  const features = data.features
    .map((f) => ({ ...f, label: FEATURE_LABELS[f.key] ?? f.key, value: f.users }))
    .sort((a, b) => b.users - a.users)
  const screens = data.screens.map((s) => ({ ...s, label: SCREEN_LABELS[s.screen] ?? s.screen, value: s.views }))

  return (
    <div className="space-y-5">
      <PageTitle
        title="Функции"
        sub={`Чем пользуются ученики. Активных за период: ${fmtNum(active)} — проценты считаются от них`}
      />
      <ChartCard
        title="Сколько учеников пользовались функцией"
        hint="Хотя бы один раз за период. Функции внизу списка — кандидаты на доработку или упрощение"
        empty={active === 0}
        chart={<CategoryBars data={features} max={active} name="Учеников" label={(r) => `${fmtNum(r.value)} · ${fmtPct(r.value, active)}`} />}
        rows={features}
        rowKey="key"
        columns={[
          { title: 'Функция', dataIndex: 'label' },
          { title: 'Учеников', dataIndex: 'users', align: 'right', sorter: (a, b) => a.users - b.users },
          { title: 'Доля активных', key: 'share', align: 'right', render: (_, r) => fmtPct(r.users, active) },
          { title: 'Действий', dataIndex: 'actions', align: 'right', sorter: (a, b) => a.actions - b.actions },
          { title: 'На ученика', key: 'per', align: 'right', render: (_, r) => (r.users ? fmtDec(r.actions / r.users) : '—') },
        ]}
      />
      <ChartCard
        title="Экраны"
        hint="Сколько раз открывали каждый экран"
        empty={screens.length === 0}
        chart={<CategoryBars data={screens} name="Просмотров" label={(r) => fmtNum(r.value)} />}
        rows={screens}
        rowKey="screen"
        columns={[
          { title: 'Экран', dataIndex: 'label' },
          { title: 'Просмотров', dataIndex: 'views', align: 'right' },
          { title: 'Учеников', dataIndex: 'users', align: 'right' },
          { title: 'На ученика', key: 'per', align: 'right', render: (_, r) => (r.users ? fmtDec(r.views / r.users) : '—') },
        ]}
      />
    </div>
  )
}
