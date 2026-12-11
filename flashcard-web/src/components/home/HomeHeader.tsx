'use client'

import Link from 'next/link'
import { useTranslation } from 'react-i18next'
import Logo from '@/components/shared/Logo'
import Avatar from '@/components/shared/Avatar'
import { useMe } from '@/lib/queries'
import { useLanguage } from '@/hooks/useLanguage'
import { formatDate } from '@/lib/format'

export default function HomeHeader() {
  const { t } = useTranslation()
  const { lang } = useLanguage()
  const { data: user } = useMe()

  return (
    <>
      <div className="header-blur sticky top-0 z-40 flex items-center gap-2 px-4 py-3">
        <Logo />
        <span className="font-display text-lg font-semibold text-ink">FlashCard</span>
      </div>
      <div className="flex items-center justify-between px-4 pb-4 pt-4">
        <div>
          <p className="text-xs capitalize text-muted">
            {formatDate(new Date(), lang, { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <h1 className="mt-0.5 font-display text-xl font-bold text-ink">
            {t('home.greeting', { name: user?.firstName ?? '' })}
          </h1>
        </div>
        <Link href="/profile" aria-label={t('profile.title')}>
          <Avatar user={user} className="h-10 w-10 rounded-full ring-2 ring-white/70 dark:ring-white/10" />
        </Link>
      </div>
    </>
  )
}
