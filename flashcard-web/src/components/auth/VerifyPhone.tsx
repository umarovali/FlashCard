'use client'

import { useEffect, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button, PasscodeInput, type PasscodeInputRef } from 'antd-mobile'
import { useTranslation } from 'react-i18next'
import { FaTelegramPlane } from 'react-icons/fa'
import { api } from '@/lib/api'
import { errorCode, errorMessage } from '@/lib/errors'
import type { OtpDelivery, OtpPurpose } from '@/lib/types'
import { FieldError, FieldLabel, FormAlert, PhoneInput, TextInput } from './fields'

const RESEND_SECONDS = 60
/** После этих ошибок родитель сам переключает вкладку и показывает причину там */
const HANDED_OFF = ['PHONE_EXISTS', 'USER_NOT_FOUND']
const digits = z.string().regex(/^\d{9}$/)

/**
 * Подтверждение номера кодом из Telegram: номер → код → onVerified(ticket).
 * Общий шаг для регистрации и восстановления пароля.
 */
export default function VerifyPhone({
  purpose,
  digits: initialDigits,
  askInvite = false,
  inviteCode: initialInvite = '',
  onVerified,
  onSendError,
}: {
  purpose: OtpPurpose
  digits: string
  /** Закрытый тест: перед номером спрашиваем код приглашения */
  askInvite?: boolean
  inviteCode?: string
  onVerified: (phone: string, ticket: string, inviteCode?: string) => void
  /** Например, при регистрации на занятый номер родитель переключит на «Вход» */
  onSendError?: (code: string | undefined, digits: string, message: string) => void
}) {
  const { t, i18n } = useTranslation()
  const [phone, setPhone] = useState<string>()
  const [delivery, setDelivery] = useState<OtpDelivery>()
  const [code, setCode] = useState('')
  const [resendIn, setResendIn] = useState(0)
  // Код приглашения, с которым отправили SMS: нужен для повторной отправки и регистрации
  const [invite, setInvite] = useState<string>()
  const codeRef = useRef<PasscodeInputRef>(null)

  useEffect(() => {
    if (resendIn <= 0) return
    const id = setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [resendIn])

  // Код уже в чате — сразу ставим курсор в поле кода, на телефоне откроется клавиатура.
  // Если нужно сначала открыть бота, клавиатура только закрыла бы кнопку.
  useEffect(() => {
    if (phone && delivery?.channel !== 'telegram-link') codeRef.current?.focus()
  }, [phone, delivery])

  const form = useForm({
    resolver: zodResolver(
      z.object({ digits, invite: askInvite ? z.string().trim().min(4) : z.string() }),
    ),
    defaultValues: { digits: initialDigits, invite: initialInvite },
  })

  const send = useMutation({
    mutationFn: ({ to, invite }: { to: string; invite?: string }) => api.sendOtp(to, purpose, i18n.language, invite),
    onSuccess: (res, { to, invite }) => {
      setPhone(to)
      setInvite(invite)
      setDelivery(res)
      setCode('')
      setResendIn(RESEND_SECONDS)
    },
    onError: (e, { to }) => {
      onSendError?.(errorCode(e), to.slice(4), errorMessage(e, t))
    },
  })

  const verify = useMutation({
    mutationFn: (value: string) => api.verifyOtp(phone!, value, purpose),
    onSuccess: ({ ticket }) => onVerified(phone!, ticket, invite),
    onError: () => setCode(''),
  })

  // Начал исправлять номер — прячем ошибку сервера
  const resetSend = send.reset
  useEffect(() => form.subscribe({ formState: { values: true }, callback: () => resetSend() }), [form, resetSend])

  const sendError = send.error && !HANDED_OFF.includes(errorCode(send.error) ?? '') ? errorMessage(send.error, t) : undefined

  if (!phone) {
    return (
      <form
        onSubmit={form.handleSubmit((v) =>
          send.mutate({ to: `+996${v.digits}`, invite: askInvite ? v.invite.trim() : undefined }),
        )}
      >
        {askInvite && (
          <div className="mb-4">
            <FieldLabel>{t('auth.inviteCode')}</FieldLabel>
            <Controller
              name="invite"
              control={form.control}
              render={({ field }) => (
                <TextInput
                  value={field.value}
                  onChange={(v) => field.onChange(v.toUpperCase().replace(/\s/g, '').slice(0, 20))}
                  placeholder={t('auth.invitePlaceholder')}
                />
              )}
            />
            {form.formState.errors.invite ? (
              <FieldError>{t('auth.inviteRequired')}</FieldError>
            ) : (
              <p className="mt-1 text-xs text-muted">{t('auth.inviteHint')}</p>
            )}
          </div>
        )}
        <FieldLabel>{t('auth.phone')}</FieldLabel>
        <Controller
          name="digits"
          control={form.control}
          render={({ field }) => <PhoneInput value={field.value} onChange={field.onChange} />}
        />
        <FieldError>{form.formState.errors.digits && t('auth.invalidPhone')}</FieldError>
        <FormAlert message={sendError} shakeKey={send.submittedAt} />
        <Button block color="primary" size="large" type="submit" loading={send.isPending} className="!mt-5">
          {t('auth.getCode')}
        </Button>
      </form>
    )
  }

  return (
    <div className="flex flex-col items-center text-center">
      {delivery?.channel === 'telegram-link' && (
        <div className="mb-5 w-full">
          <p className="font-semibold text-ink">{t('auth.telegramTitle')}</p>
          <p className="mt-1 text-sm text-muted">{t('auth.telegramSteps')}</p>
          {/* Ссылка, а не window.open: на телефоне откроется приложение Telegram */}
          <a
            href={delivery.link}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#2AABEE] py-2.5 text-[15px] font-semibold text-white active:opacity-90"
          >
            <FaTelegramPlane size={18} /> {t('auth.openTelegram')}
          </a>
        </div>
      )}
      <p className="font-semibold text-ink">{t('auth.enterCode')}</p>
      {delivery?.channel === 'dev' && (
        <p className="mt-2 rounded-lg bg-brand-soft px-3 py-1 text-xs text-brand-text">{t('auth.devCode', { code: delivery.devCode })}</p>
      )}
      {delivery?.channel === 'telegram' && (
        <p className="mt-1 text-sm text-muted">{t('auth.codeSent')}</p>
      )}
      <div className="mt-5">
        <PasscodeInput
          ref={codeRef}
          length={4}
          plain
          seperated
          value={code}
          onChange={(v) => {
            setCode(v)
            if (verify.isError) verify.reset()
          }}
          onFill={(v) => verify.mutate(v)}
          error={verify.isError}
        />
      </div>
      {verify.isPending && <p className="mt-3 text-sm text-muted">{t('common.loading')}</p>}
      <div className="w-full">
        <FormAlert
          message={verify.error ? errorMessage(verify.error, t) : sendError}
          shakeKey={verify.error ? verify.submittedAt : send.submittedAt}
        />
      </div>
      <button
        type="button"
        disabled={resendIn > 0 || send.isPending}
        onClick={() => send.mutate({ to: phone, invite })}
        className="mt-5 text-sm font-medium text-brand-text disabled:text-muted"
      >
        {resendIn > 0 ? t('auth.resendIn', { s: resendIn }) : t('auth.resend')}
      </button>
      <button type="button" onClick={() => setPhone(undefined)} className="mt-2 text-sm text-muted">
        {t('auth.changePhone')}
      </button>
    </div>
  )
}
