'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { App, Button, Card, Checkbox, Form, Input, InputNumber, Modal, Table, Tag, Typography } from 'antd'
import { CopyOutlined, PlusOutlined } from '@ant-design/icons'
import dayjs from 'dayjs'
import { api } from '@/lib/api'
import { useInvites } from '@/lib/queries'
import { PageTitle } from '@/components/PageState'
import type { Invite } from '@/lib/types'

const APP_URL = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/$/, '')
const inviteLink = (code: string) => `${APP_URL}/login?invite=${code}`

interface Values {
  count: number
  note?: string
  maxUses: number
  publish: boolean
}

export default function InvitesPage() {
  const { message } = App.useApp()
  const client = useQueryClient()
  const { data, isLoading } = useInvites()
  const [created, setCreated] = useState<string[]>()

  const create = useMutation({
    mutationFn: (v: Values) => api.createInvites({ ...v, note: v.note?.trim() || undefined }),
    onSuccess: ({ codes, published, publishError }) => {
      setCreated(codes)
      if (published) void message.success('Коды опубликованы в Telegram-канале — бот сам зачеркнёт занятые')
      else if (publishError) void message.warning(`Коды созданы, но в канал не ушли: ${publishError}`, 8)
      void client.invalidateQueries({ queryKey: ['invites'] })
    },
    onError: () => void message.error('Не удалось создать коды'),
  })

  const copy = (text: string, what = 'Скопировано') =>
    navigator.clipboard.writeText(text).then(
      () => message.success(what),
      () => message.error('Не получилось скопировать'),
    )

  const free = (data ?? []).filter((i) => i.usedCount < i.maxUses).length

  return (
    <div className="space-y-5">
      <PageTitle
        title="Коды приглашений"
        sub="Зарегистрироваться в FlashCard можно только по коду. Отправьте ученику ссылку — код подставится сам"
      />

      <Card title="Создать коды">
        <Form<Values>
          layout="inline"
          initialValues={{ count: 1, maxUses: 1, publish: false }}
          onFinish={(v) => create.mutate(v)}
          className="gap-y-3"
        >
          <Form.Item name="count" label="Сколько" rules={[{ required: true }]}>
            <InputNumber min={1} max={100} className="!w-20" />
          </Form.Item>
          <Form.Item name="maxUses" label="Человек на код" rules={[{ required: true }]} tooltip="Обычно 1 — один код на одного ученика">
            <InputNumber min={1} max={1000} className="!w-20" />
          </Form.Item>
          <Form.Item name="note" label="Для кого">
            <Input placeholder="например, Айбек, группа 7Б" maxLength={100} className="!w-64" />
          </Form.Item>
          <Form.Item name="publish" valuePropName="checked" tooltip="Бот опубликует коды постом в канале и будет зачёркивать занятые при регистрации">
            <Checkbox>Опубликовать в Telegram-канал</Checkbox>
          </Form.Item>
          <Button type="primary" htmlType="submit" icon={<PlusOutlined />} loading={create.isPending}>
            Создать
          </Button>
        </Form>
      </Card>

      <Card title={`Все коды · свободно ${free}`}>
        <Table<Invite>
          size="middle"
          rowKey="code"
          loading={isLoading}
          dataSource={data ?? []}
          pagination={{ pageSize: 25, showSizeChanger: false }}
          scroll={{ x: 800 }}
          columns={[
            {
              title: 'Код',
              dataIndex: 'code',
              render: (c: string) => <span className="font-mono text-[14px] font-semibold">{c}</span>,
            },
            { title: 'Для кого', dataIndex: 'note', render: (v: string | null) => v ?? '—' },
            {
              title: 'Статус',
              key: 'status',
              render: (_, r) =>
                r.usedCount >= r.maxUses ? (
                  <Tag>использован</Tag>
                ) : (
                  <Tag color="green">
                    свободен{r.maxUses > 1 ? ` · ${r.usedCount} из ${r.maxUses}` : ''}
                  </Tag>
                ),
              filters: [
                { text: 'Свободные', value: 'free' },
                { text: 'Использованные', value: 'used' },
              ],
              onFilter: (v, r) => (v === 'free') === r.usedCount < r.maxUses,
            },
            {
              title: 'Кто зарегистрировался',
              key: 'users',
              render: (_, r) =>
                r.users.length
                  ? r.users.map((u) => (
                      <div key={u.id}>
                        <Link href={`/users/${u.id}`}>
                          {u.firstName} {u.lastName}
                        </Link>
                        <span className="text-[12px] text-[var(--ink-2)]"> · {dayjs(u.createdAt).format('D MMM')}</span>
                      </div>
                    ))
                  : '—',
            },
            { title: 'Создан', dataIndex: 'createdAt', render: (v: string) => dayjs(v).format('D MMM YYYY') },
            {
              title: '',
              key: 'copy',
              align: 'right',
              render: (_, r) =>
                r.usedCount < r.maxUses && (
                  <Button size="small" icon={<CopyOutlined />} onClick={() => void copy(inviteLink(r.code), 'Ссылка скопирована')}>
                    Ссылка
                  </Button>
                ),
            },
          ]}
        />
      </Card>

      <Modal
        open={!!created}
        title="Коды готовы"
        onCancel={() => setCreated(undefined)}
        footer={[
          <Button
            key="copy"
            icon={<CopyOutlined />}
            onClick={() => void copy((created ?? []).map(inviteLink).join('\n'), 'Ссылки скопированы')}
          >
            Скопировать все ссылки
          </Button>,
          <Button key="ok" type="primary" onClick={() => setCreated(undefined)}>
            Готово
          </Button>,
        ]}
      >
        <p className="mb-3 text-[var(--ink-2)]">Отправьте каждому ученику его ссылку — код подставится при регистрации.</p>
        {(created ?? []).map((code) => (
          <div key={code} className="flex items-center justify-between border-b border-[var(--grid)] py-2 last:border-0">
            <span className="font-mono text-[15px] font-semibold">{code}</span>
            <Typography.Text copyable={{ text: inviteLink(code) }} className="text-[13px] !text-[var(--ink-2)]">
              {inviteLink(code).replace(/^https?:\/\//, '')}
            </Typography.Text>
          </div>
        ))}
      </Modal>
    </div>
  )
}
