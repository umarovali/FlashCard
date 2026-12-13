'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { Button, Drawer, Menu, Spin } from 'antd'
import {
  AppstoreOutlined,
  BookOutlined,
  DashboardOutlined,
  DollarOutlined,
  KeyOutlined,
  PlaySquareOutlined,
  LogoutOutlined,
  MenuOutlined,
  MobileOutlined,
  RiseOutlined,
  TeamOutlined,
} from '@ant-design/icons'
import { useAuth } from '@/store/auth'
import { useHydrated } from '@/lib/hydrated'
import { RangePicker } from '@/components/RangePicker'
import Logo from '@/components/Logo'

const NAV = [
  { key: '/', icon: <DashboardOutlined />, label: 'Обзор', range: true },
  { key: '/growth', icon: <RiseOutlined />, label: 'Рост и удержание', range: true },
  { key: '/features', icon: <AppstoreOutlined />, label: 'Функции', range: true },
  { key: '/learning', icon: <BookOutlined />, label: 'Обучение и скан', range: true },
  { key: '/audience', icon: <MobileOutlined />, label: 'Аудитория', range: false },
  { key: '/ai', icon: <DollarOutlined />, label: 'Расходы на ИИ', range: true },
  { key: '/users', icon: <TeamOutlined />, label: 'Ученики', range: false },
  { key: '/invites', icon: <KeyOutlined />, label: 'Коды приглашений', range: false },
  { key: '/stories', icon: <PlaySquareOutlined />, label: 'Истории', range: false },
]

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated()
  const token = useAuth((s) => s.token)
  const name = useAuth((s) => s.name)
  const logout = useAuth((s) => s.logout)
  const router = useRouter()
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => {
    if (hydrated && !token) router.replace('/login')
  }, [hydrated, token, router])

  if (!hydrated || !token)
    return (
      <div className="grid min-h-screen place-items-center">
        <Spin />
      </div>
    )

  const current = NAV.find((n) => (n.key === '/' ? pathname === '/' : pathname.startsWith(n.key))) ?? NAV[0]

  const nav = (
    <div className="flex h-full flex-col">
      <div className="px-5 pt-5 pb-4">
        <div className="flex items-center gap-2.5">
          <Logo size={40} />
          <div>
            <div className="text-[15px] leading-tight font-semibold">FlashCard</div>
            <div className="text-[12px] text-[var(--ink-2)]">аналитика</div>
          </div>
        </div>
      </div>
      <Menu
        mode="inline"
        selectedKeys={[current.key]}
        className="!border-e-0"
        onClick={() => setMenuOpen(false)}
        items={NAV.map((n) => ({ key: n.key, icon: n.icon, label: <Link href={n.key}>{n.label}</Link> }))}
      />
      <div className="mt-auto border-t border-[var(--grid)] p-4">
        <div className="mb-2 truncate text-[13px] text-[var(--ink-2)]">{name}</div>
        <Button
          block
          icon={<LogoutOutlined />}
          onClick={() => {
            logout()
            router.replace('/login')
          }}
        >
          Выйти
        </Button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-[var(--page)]">
      <aside className="sticky top-0 hidden h-screen w-[232px] shrink-0 border-r border-[var(--grid)] bg-white lg:block">
        {nav}
      </aside>
      <Drawer
        placement="left"
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        size={260}
        closable={false}
        styles={{ body: { padding: 0 } }}
      >
        {nav}
      </Drawer>
      <div className="min-w-0 flex-1">
        <div className="sticky top-0 z-10 flex flex-wrap items-center gap-3 border-b border-[var(--grid)] bg-white/80 px-4 py-3 backdrop-blur lg:px-6">
          <Button className="lg:!hidden" icon={<MenuOutlined />} onClick={() => setMenuOpen(true)} />
          {current.range ? <RangePicker /> : <span className="text-[14px] text-[var(--ink-2)]">{current.label}</span>}
        </div>
        <main className="mx-auto w-full max-w-[1400px] p-4 lg:p-6">{children}</main>
      </div>
    </div>
  )
}
