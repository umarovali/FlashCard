'use client'

import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { motion } from 'motion/react'
import { useAuth } from '@/store/auth'
import { useNav } from '@/store/nav'
import { useMounted } from '@/hooks/useMounted'
import { screenOf, track, trackAppOpen } from '@/lib/track'
import BottomNav from './BottomNav'
import Logo from './Logo'
import { WhatsNewOnUpdate } from './WhatsNew'

const PUBLIC_ROUTES = ['/login']
/** Экраны без нижнего меню (полноэкранные): вход, сессия «Учить», идущий тест */
const isFullscreen = (path: string) =>
  path === '/login' || (/^\/learn\/.+/.test(path) && !/^\/learn\/quiz(\/results\/.+)?$/.test(path))

export default function AppShell({ children }: { children: React.ReactNode }) {
  const mounted = useMounted()
  const token = useAuth((s) => s.token)
  const pathname = usePathname()
  const router = useRouter()
  const isPublic = PUBLIC_ROUTES.includes(pathname)
  const visit = useNav((s) => s.visit)

  // Запоминаем путь по экранам — по нему работает кнопка «назад» (store/nav)
  useEffect(() => visit(pathname), [pathname, visit])

  useEffect(() => {
    if (!mounted) return
    if (!token && !isPublic) router.replace('/login')
    if (token && isPublic) router.replace('/')
  }, [mounted, token, isPublic, router])

  // Токен лежит в localStorage — до гидратации не знаем, вошёл ли пользователь
  const ready = mounted && (isPublic ? !token : !!token)

  // Аналитика: открытие приложения и переход по экранам (только для вошедших)
  const signedIn = ready && !isPublic
  useEffect(() => {
    if (signedIn) trackAppOpen()
  }, [signedIn])
  useEffect(() => {
    if (signedIn) track('page_view', { screen: screenOf(pathname) })
  }, [signedIn, pathname])
  if (!ready) {
    return (
      <div className="relative isolate flex min-h-dvh items-center justify-center">
        <Aurora />
        <div className="animate-pulse">
          <Logo size={56} />
        </div>
      </div>
    )
  }

  const fullscreen = isFullscreen(pathname)
  return (
    // isolate — чтобы живой фон (z-index: -1) лёг под контент, а не под фон страницы
    <div className="relative isolate mx-auto min-h-dvh max-w-md">
      <Aurora />
      {/* Каждая страница плавно проявляется и чуть всплывает */}
      <motion.main
        key={pathname}
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
        className={fullscreen ? '' : 'pb-28'}
      >
        {children}
      </motion.main>
      {!fullscreen && <BottomNav />}
      {/* «Что нового» — один раз после обновления, на главной */}
      {pathname === '/' && <WhatsNewOnUpdate />}
    </div>
  )
}

/** Живой фон: цветные пятна плавают за контентом (стили — .aurora в globals.css) */
function Aurora() {
  return (
    <div aria-hidden className="aurora">
      <span />
      <span />
      <span />
    </div>
  )
}
