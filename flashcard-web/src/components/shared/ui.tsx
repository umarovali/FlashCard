'use client'

import { useRouter } from 'next/navigation'
import { motion } from 'motion/react'
import { Button, ErrorBlock, Skeleton } from 'antd-mobile'
import { LeftOutline } from 'antd-mobile-icons'
import { useTranslation } from 'react-i18next'
import { PiSparkle } from 'react-icons/pi'
import { useNavigate } from '@/store/nav'

/** Белая карточка-секция в стиле приложения */
export function Section({
  title,
  children,
  className = '',
}: {
  title?: string
  children: React.ReactNode
  className?: string
}) {
  return (
    <section className={`overflow-hidden glass rounded-2xl ${className}`}>
      {title && <p className="px-4 pb-1 pt-4 text-xs uppercase tracking-widest text-muted">{title}</p>}
      {children}
    </section>
  )
}

/** Шапка страницы: заголовок, кнопка «назад» и действие справа */
export function PageHeader({
  title,
  subtitle,
  back,
  right,
}: {
  title: string
  subtitle?: string
  /** true — шаг назад по истории; адрес — всегда на этот (родительский) экран */
  back?: boolean | string
  right?: React.ReactNode
}) {
  const router = useRouter()
  const { up } = useNavigate()
  const { t } = useTranslation()
  return (
    <header className="header-blur sticky top-0 z-40 flex items-center gap-2 px-4 pb-3 pt-4">
      {back && (
        <button
          onClick={() => (typeof back === 'string' ? up(back) : router.back())}
          aria-label={t('common.back')}
          className="-ml-2 flex h-9 w-9 items-center justify-center rounded-full text-ink active:bg-surface-2"
        >
          <LeftOutline fontSize={20} />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate font-display text-lg font-bold text-ink">{title}</h1>
        {subtitle && <p className="truncate text-xs text-muted">{subtitle}</p>}
      </div>
      {right}
    </header>
  )
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon?: React.ReactNode
  title: string
  text?: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center px-6 py-10 text-center">
      {icon && <div className="mb-3 text-4xl text-muted">{icon}</div>}
      <p className="font-semibold text-ink">{title}</p>
      {text && <p className="mt-1 text-sm text-muted">{text}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ onRetry }: { onRetry?: () => void }) {
  const { t } = useTranslation()
  return (
    <ErrorBlock status="default" title={t('common.loadError')} description="">
      {onRetry && (
        <Button size="small" color="primary" fill="outline" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      )}
    </ErrorBlock>
  )
}

export function ListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-3">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="glass rounded-2xl p-4">
          <Skeleton.Title animated />
          <Skeleton.Paragraph lineCount={2} animated />
        </div>
      ))}
    </div>
  )
}

/** Элемент списка, который мягко всплывает; index — порядок, чтобы строки появлялись одна за другой */
export function FadeIn({ index = 0, children }: { index?: number; children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: Math.min(index, 8) * 0.05, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  )
}

/** Переключатель из двух вариантов: подсветка плавно переезжает */
export function Segmented<T extends string>({
  layoutId,
  value,
  options,
  onChange,
}: {
  /** Уникальный на экране: по нему плавно переезжает подсветка */
  layoutId: string
  value: T
  options: { value: T; label: string; disabled?: boolean }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="flex rounded-xl bg-surface-2 p-1">
      {options.map((o) => (
        <button
          key={o.value}
          disabled={o.disabled}
          onClick={() => onChange(o.value)}
          className={`relative flex-1 rounded-lg py-2 text-sm font-medium transition-colors disabled:opacity-40 ${value === o.value ? 'text-ink' : 'text-muted'}`}
        >
          {value === o.value && (
            <motion.span layoutId={layoutId} className="absolute inset-0 rounded-lg bg-surface shadow-card" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />
          )}
          <span className="relative">{o.label}</span>
        </button>
      ))}
    </div>
  )
}

/** Предупреждение: переводы делает ИИ, в них бывают ошибки */
export function AiNote({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  return (
    <p className={`flex gap-2.5 rounded-2xl bg-brand-soft/60 px-3.5 py-3 text-xs leading-relaxed text-muted ${className}`}>
      <PiSparkle className="mt-0.5 shrink-0 text-brand-text" size={15} />
      <span>{t('common.aiNote')}</span>
    </p>
  )
}
