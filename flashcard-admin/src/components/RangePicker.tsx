'use client'

import { DatePicker, Segmented } from 'antd'
import dayjs from 'dayjs'
import { useRange, type RangePreset } from '@/store/range'
import { useRangeParams } from '@/lib/queries'

const PRESETS: { label: string; value: Exclude<RangePreset, 'custom'> }[] = [
  { label: '7 дней', value: '7' },
  { label: '14 дней', value: '14' },
  { label: '30 дней', value: '30' },
  { label: '90 дней', value: '90' },
  { label: 'Всё время', value: 'all' },
]

/** Период отчёта: быстрые кнопки и свои даты. Сравнение — с таким же периодом до него */
export function RangePicker() {
  const { preset, setPreset, setCustom } = useRange()
  const { from, to } = useRangeParams()
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Segmented
        value={preset === 'custom' ? undefined : preset}
        onChange={(v) => setPreset(v as Exclude<RangePreset, 'custom'>)}
        options={PRESETS}
      />
      <DatePicker.RangePicker
        value={[dayjs(from), dayjs(to)]}
        format="D MMM YYYY"
        allowClear={false}
        disabledDate={(d) => d.isAfter(dayjs(), 'day')}
        onChange={(v) => {
          if (v?.[0] && v[1]) setCustom(v[0].format('YYYY-MM-DD'), v[1].format('YYYY-MM-DD'))
        }}
        className={preset === 'custom' ? '!border-[var(--brand)]' : ''}
      />
    </div>
  )
}
