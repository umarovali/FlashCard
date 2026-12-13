'use client'

import { useEffect, useState } from 'react'
import { Button, Popup } from 'antd-mobile'
import { useTranslation } from 'react-i18next'
import { FiBookOpen, FiCamera, FiFilm, FiGlobe, FiLayers, FiList, FiRepeat, FiWifiOff } from 'react-icons/fi'
import { PiSparkle } from 'react-icons/pi'
import { RELEASES, unseenReleases, type NewsIcon, type Release } from '@/lib/releases'
import { useAuth } from '@/store/auth'
import { useNews } from '@/store/news'
import { track } from '@/lib/track'

const ICONS: Record<NewsIcon, React.ReactNode> = {
  direction: <FiRepeat size={18} />,
  card: <FiLayers size={18} />,
  scan: <FiCamera size={18} />,
  book: <FiBookOpen size={18} />,
  globe: <FiGlobe size={18} />,
  list: <FiList size={18} />,
  stories: <FiFilm size={18} />,
  wifi: <FiWifiOff size={18} />,
}

/** Окно «Что нового»: версии новые сверху, у каждой — список изменений */
export function WhatsNewPopup({ visible, releases, onClose }: { visible: boolean; releases: Release[]; onClose: () => void }) {
  const { t } = useTranslation()
  return (
    <Popup visible={visible} onMaskClick={onClose} onClose={onClose} bodyClassName="!rounded-t-3xl !bg-surface" destroyOnClose>
      <div className="flex max-h-[85dvh] flex-col gap-4 overflow-y-auto p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <div className="mx-auto h-1 w-10 rounded-full bg-line" />
        <div className="flex flex-col items-center text-center">
          <span className="bg-hero flex h-12 w-12 items-center justify-center rounded-2xl text-white">
            <PiSparkle size={24} />
          </span>
          <p className="mt-3 font-display text-xl font-bold text-ink">{t('whatsNew.title')}</p>
        </div>

        {releases.map((release) => (
          <section key={release.version} className="flex flex-col gap-3">
            <p className="text-xs uppercase tracking-widest text-muted">{t('profile.version', { version: release.version })}</p>
            {release.items.map((item) => (
              <div key={item.key} className="flex gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text">{ICONS[item.icon]}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink">{t(`whatsNew.${item.key}.title`)}</p>
                  <p className="mt-0.5 text-sm text-muted">{t(`whatsNew.${item.key}.text`)}</p>
                </div>
              </div>
            ))}
          </section>
        ))}

        <Button block color="primary" size="large" className="!mt-1 !rounded-xl" onClick={onClose}>
          {t('whatsNew.ok')}
        </Button>
      </div>
    </Popup>
  )
}

/**
 * Один раз после обновления показывает, что изменилось. Новому ученику не показываем:
 * старой версии он не видел — просто запоминаем текущую.
 */
export function WhatsNewOnUpdate() {
  const user = useAuth((s) => s.user)
  const seen = useNews((s) => s.seenVersion)
  const markSeen = useNews((s) => s.markSeen)
  const [releases, setReleases] = useState<Release[]>([])
  const latest = RELEASES[0].version

  useEffect(() => {
    if (seen === latest) return
    const unseen = unseenReleases(seen, user?.createdAt)
    if (!unseen.length) {
      markSeen(latest)
      return
    }
    // Даём странице появиться — окно не должно выскакивать раньше неё
    const timer = setTimeout(() => {
      setReleases(unseen)
      track('whats_new_show', { version: latest })
    }, 800)
    return () => clearTimeout(timer)
  }, [seen, latest, user?.createdAt, markSeen])

  const close = () => {
    setReleases([])
    markSeen(latest)
  }

  return <WhatsNewPopup visible={releases.length > 0} releases={releases} onClose={close} />
}
