'use client'

import { useState } from 'react'
import { Popup, Toast } from 'antd-mobile'
import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { FiCheck, FiCopy, FiDownload, FiExternalLink, FiMoreVertical, FiPlusSquare } from 'react-icons/fi'
import { IoShareOutline } from 'react-icons/io5'
import { useInstall, type InstallMode } from '@/lib/install'
import { track } from '@/lib/track'

type GuideMode = Exclude<InstallMode, 'prompt' | 'installed'>

const STEPS: Record<GuideMode, { key: string; Icon: React.ComponentType<{ size?: number }> }[]> = {
  ios: [
    { key: 'ios1', Icon: IoShareOutline },
    { key: 'ios2', Icon: FiPlusSquare },
    { key: 'ios3', Icon: FiCheck },
  ],
  manual: [
    { key: 'manual1', Icon: FiMoreVertical },
    { key: 'manual2', Icon: FiPlusSquare },
    { key: 'manual3', Icon: FiCheck },
  ],
  inApp: [
    { key: 'inApp1', Icon: FiMoreVertical },
    { key: 'inApp2', Icon: FiExternalLink },
    { key: 'inApp3', Icon: FiDownload },
  ],
}

/**
 * Одна точка входа для кнопок «Установить»: где можно — системное окно в одно касание,
 * иначе — шторка с инструкцией под этот телефон
 */
export function useInstallFlow() {
  const { t } = useTranslation()
  const { mode, prompt } = useInstall()
  const [guide, setGuide] = useState<GuideMode | null>(null)

  const start = async () => {
    track('install_click', { mode })
    if (mode === 'prompt') {
      const accepted = await prompt()
      track('install_result', { outcome: accepted ? 'accepted' : 'dismissed' })
      if (accepted) Toast.show({ icon: 'success', content: t('install.success') })
    } else if (mode && mode !== 'installed') setGuide(mode)
  }

  const sheet = <InstallGuide mode={guide} onClose={() => setGuide(null)} />
  return { mode, start, sheet }
}

function InstallGuide({ mode, onClose }: { mode: GuideMode | null; onClose: () => void }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  // Пока шторка закрывается, mode уже null — держим последний, чтобы содержимое не пропадало
  const [shown, setShown] = useState<GuideMode>('manual')
  if (mode && mode !== shown) setShown(mode)

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.origin)
      setCopied(true)
      setTimeout(() => setCopied(false), 2500)
    } catch {
      // Буфер обмена недоступен (старый WebView) — ничего страшного, остаётся инструкция
    }
  }

  const inApp = shown === 'inApp'
  return (
    <Popup
      visible={mode !== null}
      onMaskClick={onClose}
      onClose={onClose}
      bodyClassName="rounded-t-3xl glass-blur"
      bodyStyle={{ paddingBottom: 'max(env(safe-area-inset-bottom), 16px)' }}
    >
      <div className="px-5 pt-3">
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-line" />
        <div className="flex flex-col items-center text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- маленькая статичная иконка */}
          <img src="/icons/icon-192.png" alt="" className="h-16 w-16 rounded-2xl shadow-card" />
          <p className="mt-3 font-display text-lg font-bold text-ink">
            {t(inApp ? 'install.inAppTitle' : 'install.guideTitle')}
          </p>
          <p className="mt-1 max-w-xs text-sm text-muted">{t(inApp ? 'install.inAppText' : 'install.guideText')}</p>
        </div>

        <ol className="mt-5 flex flex-col gap-2.5">
          {STEPS[shown].map(({ key, Icon }, i) => (
            <motion.li
              key={`${shown}-${key}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 * i + 0.1 }}
              className="flex items-center gap-3 rounded-2xl glass p-3"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-hero text-sm font-bold text-white">
                {i + 1}
              </span>
              <span className="flex-1 text-sm text-ink">{t(`install.${key}`)}</span>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
                <Icon size={18} />
              </span>
            </motion.li>
          ))}
        </ol>

        {inApp && (
          <button
            type="button"
            onClick={copyLink}
            className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl glass py-3 text-sm font-semibold text-brand-text active:scale-[0.98]"
          >
            {copied ? <FiCheck size={16} /> : <FiCopy size={16} />}
            {t(copied ? 'install.copied' : 'install.copyLink')}
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          className="bg-hero mt-3 w-full rounded-2xl py-3 text-[15px] font-semibold text-white shadow-card active:scale-[0.98]"
        >
          {t('install.done')}
        </button>
      </div>
    </Popup>
  )
}
