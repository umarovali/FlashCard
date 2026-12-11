'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { AppOutline, UnorderedListOutline, UserOutline, FillinOutline } from 'antd-mobile-icons'
import { FiCamera } from 'react-icons/fi'

const TABS = [
  { href: '/', icon: AppOutline, label: 'nav.home' },
  { href: '/learn', icon: FillinOutline, label: 'nav.learn' },
  { href: '/scan', icon: null, label: 'nav.scan' },
  { href: '/cards', icon: UnorderedListOutline, label: 'nav.cards' },
  { href: '/profile', icon: UserOutline, label: 'nav.profile' },
] as const

/** Плавающая «стеклянная» панель; подсветка активной вкладки плавно перетекает между пунктами */
export default function BottomNav() {
  const pathname = usePathname()
  const { t } = useTranslation()
  const isActive = (href: string) => (href === '/' ? pathname === '/' : pathname.startsWith(href))

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-50 mx-auto max-w-md px-3 pb-[calc(env(safe-area-inset-bottom)+10px)]">
      <nav className="glass-blur pointer-events-auto rounded-[26px] shadow-[0_10px_30px_-10px_rgba(38,33,92,0.35)]">
        <ul className="grid grid-cols-5 px-1">
          {TABS.map(({ href, icon: Icon, label }) => {
            const active = isActive(href)
            if (!Icon) {
              // Центральная кнопка камеры — весь круг кликабельный
              return (
                <li key={href} className="flex justify-center">
                  <motion.div whileTap={{ scale: 0.9 }} className="-mt-6">
                    <Link
                      href={href}
                      aria-label={t(label)}
                      className={`bg-hero flex h-14 w-14 items-center justify-center rounded-full text-white ring-4 ${
                        active ? 'ring-brand-soft' : 'ring-[var(--bg)]'
                      }`}
                    >
                      <FiCamera size={22} />
                    </Link>
                  </motion.div>
                </li>
              )
            }
            return (
              <li key={href}>
                <Link
                  href={href}
                  className={`relative isolate flex flex-col items-center gap-0.5 py-2 text-[11px] transition-colors ${
                    active ? 'font-semibold text-brand-text' : 'text-muted'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="nav-active"
                      className="absolute inset-x-1.5 inset-y-1 -z-10 rounded-2xl bg-brand-soft"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  <Icon fontSize={22} />
                  <span className="leading-tight">{t(label)}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
