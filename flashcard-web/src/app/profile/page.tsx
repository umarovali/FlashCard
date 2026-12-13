'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useQueryClient } from '@tanstack/react-query'
import { Dialog, List, Toast } from 'antd-mobile'
import { useTranslation } from 'react-i18next'
import { FiAlertCircle, FiBookOpen, FiCreditCard, FiEdit2, FiInfo, FiLogOut, FiMail, FiMessageCircle, FiPhone, FiSmartphone, FiUser } from 'react-icons/fi'
import { useMe } from '@/lib/queries'
import { useAuth } from '@/store/auth'
import { formatPhone } from '@/lib/format'
import { Section } from '@/components/shared/ui'
import ProfileHeader from '@/components/profile/ProfileHeader'
import SettingsSection from '@/components/profile/SettingsSection'
import EditProfilePopup from '@/components/profile/EditProfilePopup'
import { useInstallFlow } from '@/components/install/InstallGuide'
import { WhatsNewPopup } from '@/components/shared/WhatsNew'
import { RELEASES } from '@/lib/releases'

export default function ProfilePage() {
  const { t } = useTranslation()
  const router = useRouter()
  const queryClient = useQueryClient()
  const logout = useAuth((s) => s.logout)
  const { data: user } = useMe()
  const [editing, setEditing] = useState(false)
  const [news, setNews] = useState(false)
  const install = useInstallFlow()

  if (!user) return null
  const icon = 'text-brand-text'

  const onLogout = async () => {
    const ok = await Dialog.confirm({
      content: t('profile.logoutConfirm'),
      confirmText: <span className="text-danger">{t('profile.logout')}</span>,
      cancelText: t('common.cancel'),
    })
    if (!ok) return
    logout()
    queryClient.clear()
    router.replace('/login')
  }

  return (
    <>
      <ProfileHeader user={user} />
      <div className="mt-5 flex flex-col gap-4 px-4">
        <Section title={t('profile.account')}>
          <List className="section-list">
            <List.Item prefix={<FiUser className={icon} size={17} />} extra={user.firstName}>
              {t('profile.firstName')}
            </List.Item>
            <List.Item prefix={<FiBookOpen className={icon} size={17} />} extra={user.lastName}>
              {t('profile.lastName')}
            </List.Item>
            <List.Item prefix={<FiPhone className={icon} size={17} />} extra={formatPhone(user.phone)}>
              {t('profile.phone')}
            </List.Item>
            <List.Item prefix={<FiEdit2 className={icon} size={17} />} arrow onClick={() => setEditing(true)}>
              {t('profile.editProfile')}
            </List.Item>
          </List>
        </Section>

        <div className="flex items-center justify-between bg-hero rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <FiCreditCard className="text-white/70" size={22} />
            <div>
              <p className="text-xs uppercase tracking-widest text-white/70">{t('profile.currentPlan')}</p>
              <p className="mt-0.5 font-display text-base font-bold text-white">{t('profile.free')}</p>
            </div>
          </div>
          <button
            onClick={() => Toast.show({ content: t('profile.upgradeSoon') })}
            className="rounded-xl bg-white px-4 py-2 text-sm font-semibold text-[#4A3FA0]"
          >
            {t('profile.upgrade')}
          </button>
        </div>

        <SettingsSection />

        <Section title={t('profile.info')}>
          <List className="section-list">
            {install.mode && install.mode !== 'installed' && (
              <List.Item
                prefix={<FiSmartphone className={icon} size={17} />}
                description={t('install.profileHint')}
                arrow
                onClick={install.start}
              >
                {t('install.profileItem')}
              </List.Item>
            )}
            <List.Item prefix={<FiInfo className={icon} size={17} />} arrow onClick={() => router.push('/profile/about')}>
              {t('profile.about')}
            </List.Item>
            <List.Item prefix={<FiMessageCircle className={icon} size={17} />} arrow onClick={() => router.push('/profile/faq')}>
              {t('profile.faq')}
            </List.Item>
            <List.Item prefix={<FiAlertCircle className={icon} size={17} />} arrow onClick={() => router.push('/profile/feedback?type=bug')}>
              {t('profile.report')}
            </List.Item>
            <List.Item
              prefix={<FiMail className={icon} size={17} />}
              description={t('profile.contactText')}
              arrow
              onClick={() => router.push('/profile/feedback?type=question')}
            >
              {t('profile.contact')}
            </List.Item>
          </List>
        </Section>

        <button
          onClick={onLogout}
          className="mb-4 flex w-full items-center justify-center gap-2 glass rounded-2xl py-3 text-sm font-semibold text-danger transition-transform active:scale-[0.98]"
        >
          <FiLogOut size={17} />
          {t('profile.logout')}
        </button>
        {/* Версия — заодно вход в «Что нового» */}
        <button onClick={() => setNews(true)} className="mx-auto mb-4 flex flex-col items-center gap-0.5 text-xs text-muted">
          <span>FlashCard · {t('profile.version', { version: process.env.NEXT_PUBLIC_APP_VERSION })}</span>
          <span className="font-medium text-brand-text">{t('whatsNew.showAll')}</span>
        </button>
        <WhatsNewPopup visible={news} releases={RELEASES} onClose={() => setNews(false)} />
      </div>

      <EditProfilePopup user={user} visible={editing} onClose={() => setEditing(false)} />
      {install.sheet}
    </>
  )
}
