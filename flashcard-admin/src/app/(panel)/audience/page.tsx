'use client'

import { useAudience } from '@/lib/queries'
import { fmtPct } from '@/lib/format'
import { AUDIENCE_LABELS, valueLabel } from '@/lib/labels'
import { ChartCard } from '@/components/ChartCard'
import { CategoryBars } from '@/components/charts/Charts'
import { PageState, PageTitle } from '@/components/PageState'
import type { Audience, Breakdown } from '@/lib/types'

const KEYS = ['os', 'browser', 'standalone', 'lang', 'translationLang', 'accent', 'theme', 'skin'] as const satisfies (keyof Audience)[]

export default function AudiencePage() {
  const { data, isLoading, error } = useAudience()
  if (!data) return <PageState loading={isLoading} error={error} />
  const total = data.usersWithDevice

  return (
    <div className="space-y-5">
      <PageTitle
        title="Аудитория"
        sub={`Устройства и настройки учеников — по последнему входу каждого. Есть данные о ${total} из ${data.usersTotal} учеников`}
      />
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        {KEYS.map((key) => {
          const rows = (data[key] as Breakdown).map((r) => ({ ...r, label: valueLabel(r.value), value: r.users, raw: r.value }))
          return (
            <ChartCard
              key={key}
              title={AUDIENCE_LABELS[key]}
              empty={rows.length === 0}
              chart={<CategoryBars data={rows} max={total} name="Учеников" label={(r) => `${r.value} · ${fmtPct(r.value, total)}`} />}
              rows={rows}
              rowKey="raw"
              columns={[
                { title: 'Значение', dataIndex: 'label' },
                { title: 'Учеников', dataIndex: 'users', align: 'right' },
                { title: 'Доля', key: 'share', align: 'right', render: (_, r) => fmtPct(r.users, total) },
              ]}
            />
          )
        })}
      </div>
    </div>
  )
}
