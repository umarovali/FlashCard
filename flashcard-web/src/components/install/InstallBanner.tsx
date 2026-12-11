'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { FiX } from 'react-icons/fi'
import { useInstallBanner } from '@/lib/install'
import { useInstallFlow } from './InstallGuide'
import { track } from '@/lib/track'

/** Баннер на главной: «Установите FlashCard». Скрыли крестиком — больше не показываем, кнопка есть в профиле */
export default function InstallBanner() {
  const { t } = useTranslation()
  const { mode, start, sheet } = useInstallFlow()
  const { dismissed, dismiss } = useInstallBanner()
  const visible = mode !== null && mode !== 'installed' && !dismissed

  return (
    <>
      <AnimatePresence initial={false}>
        {visible && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            transition={{ duration: 0.25 }}
            className="mb-4 overflow-hidden px-4"
          >
            <div className="relative flex items-center gap-3 overflow-hidden rounded-2xl glass p-3.5">
              {/* Мягкое свечение фирменного цвета за иконкой */}
              <div className="bg-hero pointer-events-none absolute -left-6 -top-8 h-24 w-24 rounded-full opacity-25 blur-2xl" />
              {/* eslint-disable-next-line @next/next/no-img-element -- маленькая статичная иконка */}
              <img src="/icons/icon-192.png" alt="" className="relative h-11 w-11 rounded-xl shadow-card" />
              <div className="relative min-w-0 flex-1">
                <p className="font-semibold text-ink">{t('install.bannerTitle')}</p>
                <p className="text-xs text-muted">{t('install.bannerText')}</p>
              </div>
              <button
                type="button"
                onClick={start}
                className="bg-hero relative rounded-xl px-3 py-1.5 text-sm font-semibold text-white active:scale-95"
              >
                {t('install.install')}
              </button>
              <button
                type="button"
                onClick={() => {
                  dismiss()
                  track('install_banner_hide')
                }}
                aria-label={t('install.hide')}
                className="relative -mr-1 flex h-7 w-7 items-center justify-center rounded-full text-muted active:bg-current/10"
              >
                <FiX size={16} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {sheet}
    </>
  )
}
