'use client'

import { useState } from 'react'
import { Input } from 'antd-mobile'
import { ExclamationCircleFill, EyeInvisibleOutline, EyeOutline, InformationCircleFill } from 'antd-mobile-icons'
import { AnimatePresence, motion } from 'motion/react'
import { useTranslation } from 'react-i18next'

const box = 'mt-1.5 flex items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2'

export function FieldLabel({ children }: { children: React.ReactNode }) {
  return <label className="text-sm font-medium text-ink">{children}</label>
}

export function FieldError({ children }: { children?: React.ReactNode }) {
  return children ? <p className="mt-1 text-xs text-danger">{children}</p> : null
}

/**
 * Ошибка сервера прямо в форме, а не тостом посреди экрана.
 * shakeKey меняется при каждой новой попытке — плашка вздрагивает, даже если текст тот же.
 */
export function FormAlert({
  message,
  shakeKey,
  tone = 'danger',
  className = 'mt-4',
}: {
  message?: string
  shakeKey?: number
  /** info — подсказка, почему нас перевели на другой шаг (например, «номер не зарегистрирован») */
  tone?: 'danger' | 'info'
  className?: string
}) {
  const colors =
    tone === 'danger'
      ? 'border-danger/20 from-danger/12 to-danger/4 text-danger'
      : 'border-brand/20 from-brand/12 to-brand/4 text-brand-text'
  return (
    <AnimatePresence initial={false}>
      {message && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: 0.25, ease: 'easeOut' }}
          className="overflow-hidden"
        >
          <motion.div
            key={shakeKey}
            role="alert"
            animate={tone === 'danger' ? { x: [0, -6, 6, -4, 4, 0] } : undefined}
            transition={{ duration: 0.4 }}
            className={`${className} flex items-center gap-2.5 rounded-xl border bg-linear-to-r px-3 py-2.5 text-left text-sm font-medium backdrop-blur-sm ${colors}`}
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-current/12">
              {tone === 'danger' ? <ExclamationCircleFill fontSize={16} /> : <InformationCircleFill fontSize={16} />}
            </span>
            <span>{message}</span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Номер без кода страны: 9 цифр, +996 подставляется сам */
export function PhoneInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className={box}>
      <span className="font-medium text-ink">+996</span>
      <Input
        value={value}
        onChange={(v) => onChange(v.replace(/\D/g, '').slice(0, 9))}
        placeholder="700 123 456"
        type="tel"
        inputMode="numeric"
        autoComplete="tel-national"
        clearable
      />
    </div>
  )
}

/** Пароль с кнопкой «показать» — на телефоне легко ошибиться при вводе */
export function PasswordInput({
  value,
  onChange,
  autoComplete,
}: {
  value: string
  onChange: (v: string) => void
  autoComplete: 'current-password' | 'new-password'
}) {
  const { t } = useTranslation()
  const [visible, setVisible] = useState(false)
  return (
    <div className={box}>
      <Input value={value} onChange={onChange} type={visible ? 'text' : 'password'} autoComplete={autoComplete} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={t('auth.showPassword')}
        aria-pressed={visible}
        className="text-muted"
      >
        {visible ? <EyeOutline fontSize={18} /> : <EyeInvisibleOutline fontSize={18} />}
      </button>
    </div>
  )
}

/** Обычное текстовое поле в том же стиле */
export function TextInput({
  value,
  onChange,
  autoComplete,
  placeholder,
}: {
  value: string
  onChange: (v: string) => void
  autoComplete?: string
  placeholder?: string
}) {
  return (
    <div className={box}>
      <Input value={value} onChange={onChange} autoComplete={autoComplete} placeholder={placeholder} />
    </div>
  )
}
