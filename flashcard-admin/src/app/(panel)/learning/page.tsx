'use client'

import Link from 'next/link'
import { Card, Table, Tag, Tooltip } from 'antd'
import { useLearning } from '@/lib/queries'
import { fmtDec, fmtLocalTime, fmtNum, fmtPct } from '@/lib/format'
import type { ScanFailure } from '@/lib/types'
import { EDIT_FIELDS, QUIZ_MODES, SCAN_ERRORS, SPEAK_SOURCES } from '@/lib/labels'
import { ChartCard } from '@/components/ChartCard'
import { CategoryBars } from '@/components/charts/Charts'
import { PageState, PageTitle } from '@/components/PageState'
import { StatTile, Tiles } from '@/components/StatTile'

export default function LearningPage() {
  const { data, isLoading, error } = useLearning()
  if (!data) return <PageState loading={isLoading} error={error} />
  const { scan, reviews, words, edits } = data
  const scansTotal = scan.ok + scan.failed

  const quizzes = data.quizzes.map((q) => ({ ...q, label: QUIZ_MODES[q.mode] ?? q.mode, value: q.avgScore }))
  const failures = scan.failures.map((f) => ({ ...f, label: SCAN_ERRORS[f.code] ?? f.code, value: f.count }))
  const fields = edits.fields.map((f) => ({ ...f, label: EDIT_FIELDS[f.field] ?? f.field, value: f.count }))
  const speak = data.speak.map((s) => ({ ...s, label: SPEAK_SOURCES[s.source] ?? s.source, value: s.count }))
  const speakTotal = speak.reduce((n, s) => n + s.count, 0)

  return (
    <div className="space-y-5">
      <PageTitle title="Обучение и скан" sub="Насколько хорошо работает сканер и как ученики учат слова" />

      <Tiles>
        <StatTile
          title="Сканы без ошибок"
          value={scan.ok}
          format={() => fmtPct(scan.ok, scansTotal)}
          sub={`${fmtNum(scan.ok)} из ${fmtNum(scansTotal)} сканов`}
        />
        <StatTile
          title="Время скана"
          value={scan.avgDurationMs / 1000}
          format={(v) => (scansTotal ? `${fmtDec(v)} с` : '—')}
          hint="В среднем от отправки фото до готовых карточек"
        />
        <StatTile
          title="Карточек за скан"
          value={scan.avgCards}
          format={(v) => (scan.ok ? fmtDec(v) : '—')}
          sub={`всего ${fmtNum(scan.cardsScanned)} карточек`}
        />
        <StatTile
          title="Исправили карточку"
          value={edits.cards}
          hint="Ученик поменял слово, перевод или транскрипцию — значит, ИИ ошибся. Чем меньше, тем лучше"
          sub={scan.cardsScanned ? `${fmtPct(edits.cards, scan.cardsScanned)} от отсканированных` : undefined}
        />
        <StatTile title="Повторений карточек" value={reviews.total} sub={`${fmtNum(reviews.users)} учеников`} />
        <StatTile title="Ответили «знаю»" value={reviews.known} format={() => fmtPct(reviews.known, reviews.total)} sub="от всех повторений" />
        <StatTile title="Карточек у ученика" value={words.avgCards} format={(v) => fmtDec(v, 0)} hint="В среднем, за всё время" sub={`всего ${fmtNum(words.cards)}`} />
        <StatTile title="Выучено слов у ученика" value={words.avgKnown} format={(v) => fmtDec(v, 0)} hint="В среднем, за всё время" sub={`всего ${fmtNum(words.known)}`} />
      </Tiles>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <ChartCard
          title="Средний результат"
          hint="Процент правильных ответов в тесте и диктанте"
          empty={quizzes.length === 0}
          chart={<CategoryBars data={quizzes} max={100} name="Результат" format={(v) => `${Math.round(v)}%`} />}
          rows={quizzes}
          rowKey="mode"
          columns={[
            { title: 'Режим', dataIndex: 'label' },
            { title: 'Пройдено', dataIndex: 'count', align: 'right' },
            { title: 'Средний результат', dataIndex: 'avgScore', align: 'right', render: (v: number) => `${Math.round(v)}%` },
            { title: 'Слов в среднем', dataIndex: 'avgWords', align: 'right', render: (v: number) => fmtDec(v) },
          ]}
        />
        <ChartCard
          title="Почему сканы не получились"
          empty={failures.length === 0}
          chart={<CategoryBars data={failures} name="Сканов" label={(r) => `${r.value} · ${fmtPct(r.value, scan.failed)}`} />}
          rows={failures}
          rowKey="code"
          columns={[
            { title: 'Причина', dataIndex: 'label' },
            { title: 'Код', dataIndex: 'code' },
            { title: 'Сканов', dataIndex: 'count', align: 'right' },
          ]}
        />
        <ChartCard
          title="Что исправляют в карточках"
          hint="Ошибки ИИ, которые ученики заметили сами"
          empty={fields.length === 0}
          chart={<CategoryBars data={fields} name="Правок" />}
          rows={fields}
          rowKey="field"
          columns={[
            { title: 'Поле', dataIndex: 'label' },
            { title: 'Правок', dataIndex: 'count', align: 'right' },
          ]}
        />
        <ChartCard
          title="Откуда звучит произношение"
          hint="«Голос телефона» — запасной вариант, если сервер не ответил. Много таких — проблема со связью или сервером"
          empty={speak.length === 0}
          chart={<CategoryBars data={speak} name="Раз" label={(r) => `${fmtNum(r.value)} · ${fmtPct(r.value, speakTotal)}`} />}
          rows={speak}
          rowKey="source"
          columns={[
            { title: 'Источник', dataIndex: 'label' },
            { title: 'Раз', dataIndex: 'count', align: 'right' },
          ]}
        />
      </div>

      <Card
        title="Последние ошибки сканера"
        extra={<span className="text-[13px] text-[var(--ink-2)]">за период, до 100 последних · время по Бишкеку</span>}
        styles={{ body: { padding: 0 } }}
      >
        <Table<ScanFailure>
          rowKey="id"
          size="small"
          dataSource={scan.recentFailures}
          pagination={{ pageSize: 10, hideOnSinglePage: true }}
          locale={{ emptyText: 'Ошибок не было 🎉' }}
          scroll={{ x: 760 }}
          columns={[
            { title: 'Когда', dataIndex: 'at', width: 130, render: (at: string) => fmtLocalTime(at) },
            {
              title: 'Ученик',
              dataIndex: 'name',
              render: (name: string, r) => <Link href={`/users/${r.userId}`}>{name || 'Без имени'}</Link>,
            },
            {
              title: 'Причина',
              dataIndex: 'code',
              render: (code: string, r) => (
                <div>
                  <div>{SCAN_ERRORS[code] ?? code}</div>
                  {r.detail && (
                    <Tooltip title={r.detail}>
                      <div className="max-w-[280px] truncate text-[12px] text-[var(--ink-2)]">{r.detail}</div>
                    </Tooltip>
                  )}
                </div>
              ),
            },
            {
              title: 'Попыток',
              dataIndex: 'attempts',
              align: 'right',
              width: 90,
              render: (n: number) => (n === 0 ? <Tooltip title="До ИИ не дошло (например, плохое фото)">—</Tooltip> : n),
            },
            {
              title: 'Ждал',
              dataIndex: 'durationMs',
              align: 'right',
              width: 80,
              render: (ms: number) => `${fmtDec(ms / 1000, 0)} с`,
            },
            {
              title: 'Потом получилось',
              dataIndex: 'recovered',
              width: 150,
              render: (ok: boolean) =>
                ok ? <Tag color="green">Да, в течение часа</Tag> : <Tag>Нет</Tag>,
            },
          ]}
        />
      </Card>
    </div>
  )
}
