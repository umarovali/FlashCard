'use client'
/* eslint-disable @next/next/no-img-element -- обложки из Vercel Blob / по ссылке */

import { useEffect, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { Alert, App, Button, Card, Popconfirm, Table, Tag, Tooltip } from 'antd'
import { ArrowDownOutlined, ArrowUpOutlined, DeleteOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons'
import { api } from '@/lib/api'
import { useStories } from '@/lib/queries'
import { NOT_CONNECTED, storageConnected } from '@/lib/upload'
import { PageState, PageTitle } from '@/components/PageState'
import StoryEditor from '@/components/stories/StoryEditor'
import type { AdminStory, StoriesAdmin } from '@/lib/types'

function status(s: AdminStory): { label: string; color: string } {
  if (!s.published) return { label: 'Черновик', color: 'default' }
  const now = dayjs()
  if (s.startsAt && dayjs(s.startsAt).isAfter(now)) return { label: 'Запланирована', color: 'blue' }
  if (s.endsAt && !dayjs(s.endsAt).isAfter(now)) return { label: 'Завершена', color: 'default' }
  return { label: 'Показывается', color: 'green' }
}

const pct = (part: number, total: number) => (total ? `${Math.round((part / total) * 100)}%` : '—')
const when = (iso: string | null, empty: string) => (iso ? dayjs(iso).format('D MMM, HH:mm') : empty)

export default function StoriesPage() {
  const { message } = App.useApp()
  const client = useQueryClient()
  const { data, isLoading, error } = useStories()
  // null — закрыт, 'new' — новая, иначе правим эту
  const [editing, setEditing] = useState<AdminStory | 'new' | null>(null)
  const [connected, setConnected] = useState(true)
  useEffect(() => {
    void storageConnected().then(setConnected)
  }, [])

  const reorder = useMutation({
    mutationFn: api.reorderStories,
    onMutate: (ids) => {
      client.setQueryData<StoriesAdmin>(['stories'], (d) =>
        d ? { ...d, stories: ids.map((id) => d.stories.find((s) => s.id === id)!).filter(Boolean) } : d,
      )
    },
    onError: () => void message.error('Не удалось изменить порядок'),
    onSettled: () => void client.invalidateQueries({ queryKey: ['stories'] }),
  })
  const remove = useMutation({
    mutationFn: api.deleteStory,
    onSuccess: () => {
      void message.success('История удалена')
      void client.invalidateQueries({ queryKey: ['stories'] })
    },
    onError: () => void message.error('Не удалось удалить'),
  })

  const stories = data?.stories ?? []
  const move = (i: number, dir: -1 | 1) => {
    const ids = stories.map((s) => s.id)
    ;[ids[i], ids[i + dir]] = [ids[i + dir], ids[i]]
    reorder.mutate(ids)
  }

  return (
    <div className="space-y-5">
      <PageTitle
        title="Истории"
        sub="Плитки на главной сайта учеников. Сначала ученик видит непросмотренные, дальше — в порядке этого списка"
      />
      {!connected && <Alert type="warning" showIcon title="Загрузка файлов пока не работает" description={NOT_CONNECTED} />}
      <PageState loading={isLoading} error={error} />

      {data && (
        <Card
          title={`Все истории · ${stories.length}`}
          extra={
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setEditing('new')}>
              Новая история
            </Button>
          }
        >
          <Table<AdminStory>
            size="middle"
            rowKey="id"
            dataSource={stories}
            pagination={false}
            scroll={{ x: 900 }}
            locale={{ emptyText: 'Историй пока нет — создайте первую' }}
            columns={[
              {
                title: 'Порядок',
                key: 'order',
                width: 90,
                render: (_, __, i) => (
                  <div className="flex gap-1">
                    <Button size="small" type="text" icon={<ArrowUpOutlined />} disabled={i === 0 || reorder.isPending} onClick={() => move(i, -1)} />
                    <Button
                      size="small"
                      type="text"
                      icon={<ArrowDownOutlined />}
                      disabled={i === stories.length - 1 || reorder.isPending}
                      onClick={() => move(i, 1)}
                    />
                  </div>
                ),
              },
              {
                title: 'История',
                key: 'story',
                render: (_, s) => (
                  <button className="flex items-center gap-3 text-left" onClick={() => setEditing(s)}>
                    <img src={s.cover} alt="" className="h-[60px] w-[50px] rounded-xl object-cover" />
                    <span>
                      <span className="block font-semibold">{s.title}</span>
                      <span className="text-[12px] text-[var(--ink-2)]">
                        Слайдов: {s.slides.length}
                        {s.buttonText ? ` · кнопка «${s.buttonText}»` : ''}
                      </span>
                    </span>
                  </button>
                ),
              },
              {
                title: 'Статус',
                key: 'status',
                render: (_, s) => {
                  const st = status(s)
                  return (
                    <div>
                      <Tag color={st.color}>{st.label}</Tag>
                      <div className="mt-1 text-[12px] text-[var(--ink-2)]">
                        {when(s.startsAt, 'сразу')} → {when(s.endsAt, 'без конца')}
                      </div>
                    </div>
                  )
                },
              },
              {
                title: <Tooltip title="Сколько учеников открыли историю (админы не считаются)">Открыли</Tooltip>,
                key: 'views',
                align: 'right',
                render: (_, s) => (
                  <div>
                    <div className="font-semibold tabular-nums">{s.views}</div>
                    <div className="text-[12px] text-[var(--ink-2)]">{pct(s.views, data.students)} учеников</div>
                  </div>
                ),
              },
              {
                title: <Tooltip title="Досмотрели до конца последнего слайда">Досмотрели</Tooltip>,
                key: 'completions',
                align: 'right',
                render: (_, s) => (
                  <div>
                    <div className="font-semibold tabular-nums">{s.completions}</div>
                    <div className="text-[12px] text-[var(--ink-2)]">{pct(s.completions, s.views)} открывших</div>
                  </div>
                ),
              },
              {
                title: 'Нажали кнопку',
                key: 'clicks',
                align: 'right',
                render: (_, s) =>
                  s.buttonText ? (
                    <div>
                      <div className="font-semibold tabular-nums">{s.clicks}</div>
                      <div className="text-[12px] text-[var(--ink-2)]">{pct(s.clicks, s.views)} открывших</div>
                    </div>
                  ) : (
                    <span className="text-[var(--ink-2)]">—</span>
                  ),
              },
              {
                title: '',
                key: 'actions',
                align: 'right',
                render: (_, s) => (
                  <div className="flex justify-end gap-1">
                    <Button size="small" icon={<EditOutlined />} onClick={() => setEditing(s)}>
                      Изменить
                    </Button>
                    <Popconfirm
                      title="Удалить историю?"
                      description="Статистика по ней тоже удалится"
                      okText="Удалить"
                      cancelText="Отмена"
                      okButtonProps={{ danger: true }}
                      onConfirm={() => remove.mutate(s.id)}
                    >
                      <Button size="small" danger icon={<DeleteOutlined />} />
                    </Popconfirm>
                  </div>
                ),
              },
            ]}
          />
        </Card>
      )}

      {editing && (
        <StoryEditor
          key={editing === 'new' ? 'new' : editing.id}
          story={editing === 'new' ? null : editing}
          open
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}
