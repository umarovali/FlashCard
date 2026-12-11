'use client'

import { useDeferredValue, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, Input, Table, Tag } from 'antd'
import { SearchOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { useUsers } from '@/lib/queries'
import { fmtAgo, fmtNum, fmtUsd } from '@/lib/format'
import { valueLabel } from '@/lib/labels'
import { PageTitle } from '@/components/PageState'
import type { UserRow } from '@/lib/types'

const n = (v: number) => <span className="tabular">{fmtNum(v)}</span>

export default function UsersPage() {
  const [search, setSearch] = useState('')
  const deferred = useDeferredValue(search.trim())
  const { data, isLoading, error } = useUsers(deferred)
  const router = useRouter()

  return (
    <div className="space-y-5">
      <PageTitle title="Ученики" sub="Все зарегистрированные. Нажмите на строку, чтобы открыть историю ученика" />
      <Card>
        <Input
          allowClear
          prefix={<SearchOutlined />}
          placeholder="Имя, фамилия, телефон или код приглашения"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="!mb-4 max-w-[420px]"
        />
        <Table<UserRow>
          size="middle"
          rowKey="id"
          loading={isLoading}
          dataSource={data ?? []}
          locale={{ emptyText: error ? 'Не удалось загрузить' : 'Никого не нашли' }}
          pagination={{ pageSize: 25, showSizeChanger: false }}
          scroll={{ x: 'max-content' }}
          className="nowrap-table"
          onRow={(r) => ({ onClick: () => router.push(`/users/${r.id}`), className: 'cursor-pointer' })}
          columns={[
            {
              title: 'Ученик',
              key: 'name',
              fixed: 'left',
              render: (_, r) => (
                <div>
                  <div className="font-medium">
                    {r.firstName} {r.lastName} {r.isAdmin && <Tag color="purple">админ</Tag>}
                  </div>
                  <div className="text-[12px] text-[var(--ink-2)]">{r.phone}</div>
                </div>
              ),
            },
            {
              title: 'Регистрация',
              dataIndex: 'createdAt',
              render: (v: string) => dayjs(v).format('D MMM YYYY'),
              sorter: (a, b) => a.createdAt.localeCompare(b.createdAt),
            },
            {
              title: 'Последний вход',
              dataIndex: 'lastActiveAt',
              render: fmtAgo,
              sorter: (a, b) => (a.lastActiveAt ?? '').localeCompare(b.lastActiveAt ?? ''),
              defaultSortOrder: 'descend',
            },
            { title: 'Дней активен', dataIndex: 'activeDays', align: 'right', render: n, sorter: (a, b) => a.activeDays - b.activeDays },
            { title: 'Сканы', dataIndex: 'scans', align: 'right', render: n, sorter: (a, b) => a.scans - b.scans },
            {
              title: 'Карточки / выучено',
              key: 'cards',
              align: 'right',
              render: (_, r) => (
                <span className="tabular">
                  {fmtNum(r.cards)} / {fmtNum(r.known)}
                </span>
              ),
              sorter: (a, b) => a.cards - b.cards,
            },
            { title: 'Повторения', dataIndex: 'reviews', align: 'right', render: n, sorter: (a, b) => a.reviews - b.reviews },
            { title: 'Тесты', dataIndex: 'quizzes', align: 'right', render: n, sorter: (a, b) => a.quizzes - b.quizzes },
            {
              title: 'ИИ',
              dataIndex: 'costUsd',
              align: 'right',
              render: (v: number) => <span className="tabular">{fmtUsd(v)}</span>,
              sorter: (a, b) => a.costUsd - b.costUsd,
            },
            {
              title: 'Устройство',
              key: 'device',
              render: (_, r) =>
                r.os ? (
                  <span className="text-[13px]">
                    {valueLabel(r.os)} · {valueLabel(r.browser ?? '?')}
                    {r.standalone && <Tag className="!ml-1.5">на экране</Tag>}
                  </span>
                ) : (
                  '—'
                ),
            },
            { title: 'Код', dataIndex: 'inviteCode', render: (v: string | null) => v ?? '—' },
          ]}
        />
      </Card>
    </div>
  )
}
