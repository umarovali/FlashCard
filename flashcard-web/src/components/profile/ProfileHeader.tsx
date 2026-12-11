'use client'

import { ImageViewer } from 'antd-mobile'
import { CalendarOutline } from 'antd-mobile-icons'
import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { useLanguage } from '@/hooks/useLanguage'
import { formatDate, formatPhone } from '@/lib/format'
import type { User } from '@/lib/types'
import Avatar from '@/components/shared/Avatar'

export default function ProfileHeader({ user }: { user: User }) {
  const { t } = useTranslation()
  const { lang } = useLanguage()

  return (
    <div className="bg-hero relative overflow-hidden rounded-b-[28px] px-4 pb-6 pt-6 text-white">
      <div className="absolute -left-10 -top-10 h-40 w-40 rounded-full bg-white/5" />
      <div className="absolute -bottom-8 -right-8 h-32 w-32 rounded-full bg-white/5" />
      <div className="absolute right-32 top-4 h-16 w-16 rounded-full bg-white/5" />

      <div className="relative z-10 flex items-center gap-4">
        {/* Фото можно открыть на весь экран и приблизить пальцами */}
        <motion.button
          type="button"
          whileTap={user.avatar ? { scale: 0.94 } : undefined}
          disabled={!user.avatar}
          onClick={() => user.avatar && ImageViewer.show({ image: user.avatar })}
          aria-label={t('profile.viewPhoto')}
          className="shrink-0"
        >
          <Avatar user={user} className="h-16 w-16 rounded-2xl shadow-lg ring-2 ring-white/25" textClassName="text-xl" />
        </motion.button>
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-xs uppercase tracking-widest text-white/60">{t('profile.title')}</p>
          <h2 className="truncate font-display text-lg font-bold text-white">
            {user.firstName} {user.lastName}
          </h2>
          <p className="text-sm text-white/70">{formatPhone(user.phone)}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-white/50">
            <CalendarOutline fontSize={12} />
            {t('profile.registeredAt', { date: formatDate(user.createdAt, lang) })}
          </p>
        </div>
      </div>
    </div>
  )
}
