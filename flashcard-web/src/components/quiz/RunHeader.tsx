'use client'

import { Dialog, ProgressBar } from 'antd-mobile'
import { CloseOutline } from 'antd-mobile-icons'
import { useTranslation } from 'react-i18next'
import { useNavigate } from '@/store/nav'

/** Крестик (с вопросом, если ответы уже есть), полоса прогресса и «3/30» */
export default function RunHeader({ index, total }: { index: number; total: number }) {
  const { t } = useTranslation()
  const { up } = useNavigate()

  const close = async () => {
    if (index > 0) {
      const ok = await Dialog.confirm({
        content: t('quiz.leaveConfirm'),
        confirmText: <span className="text-danger">{t('quiz.leave')}</span>,
        cancelText: t('common.cancel'),
      })
      if (!ok) return
    }
    up('/learn/quiz')
  }

  return (
    <div className="flex items-center gap-3">
      <button onClick={close} aria-label={t('common.close')} className="-ml-2 flex h-9 w-9 items-center justify-center rounded-full text-ink active:bg-surface-2">
        <CloseOutline fontSize={22} />
      </button>
      <ProgressBar
        percent={(index / total) * 100}
        className="flex-1"
        style={{ '--track-width': '8px', '--fill-color': 'var(--brand)', '--track-color': 'var(--line)' } as React.CSSProperties}
      />
      <span className="text-sm tabular-nums text-muted">
        {Math.min(index + 1, total)}/{total}
      </span>
    </div>
  )
}
