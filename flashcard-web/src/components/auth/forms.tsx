'use client'

import { useEffect } from 'react'
import { useMutation } from '@tanstack/react-query'
import { useForm, Controller, type FieldValues, type UseFormReturn } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from 'antd-mobile'
import { useTranslation } from 'react-i18next'
import type { TFunction } from 'i18next'
import { api } from '@/lib/api'
import { errorCode, errorMessage } from '@/lib/errors'
import type { AuthResponse } from '@/lib/types'
import { FieldError, FieldLabel, FormAlert, PasswordInput, PhoneInput, TextInput } from './fields'

// Как на сервере: bcrypt учитывает только 72 байта
const password = z.string().min(6).max(72)
const name = z.string().trim().min(1).max(50)

/** Текст ошибки для плашки; кроме кодов, после которых форма сама уходит на другой шаг */
function inlineError(e: Error | null, t: TFunction, redirects: string[]) {
  return e && !redirects.includes(errorCode(e) ?? '') ? errorMessage(e, t) : undefined
}

/** Начал исправлять поля — прячем ошибку сервера */
function useClearOnEdit<T extends FieldValues>(form: UseFormReturn<T>, reset: () => void) {
  useEffect(() => form.subscribe({ formState: { values: true }, callback: () => reset() }), [form, reset])
}

/** Вход: номер + пароль, без кода */
export function SignInForm({
  digits,
  onSuccess,
  onForgot,
  onNotRegistered,
}: {
  digits: string
  onSuccess: (res: AuthResponse) => void
  /** message — почему перевели на сброс пароля (покажем на следующем шаге) */
  onForgot: (digits: string, message?: string) => void
  onNotRegistered: (digits: string, message: string) => void
}) {
  const { t } = useTranslation()
  const form = useForm({
    resolver: zodResolver(z.object({ digits: z.string().regex(/^\d{9}$/), password: z.string().min(1) })),
    defaultValues: { digits, password: '' },
  })

  const login = useMutation({
    mutationFn: api.login,
    onSuccess,
    onError: (e) => {
      // Старый аккаунт без пароля — сразу ведём задавать пароль; номера нет — на регистрацию
      if (errorCode(e) === 'PASSWORD_NOT_SET') onForgot(form.getValues('digits'), errorMessage(e, t))
      if (errorCode(e) === 'USER_NOT_FOUND') onNotRegistered(form.getValues('digits'), errorMessage(e, t))
    },
  })
  useClearOnEdit(form, login.reset)

  const { errors } = form.formState
  return (
    <form onSubmit={form.handleSubmit((v) => login.mutate({ phone: `+996${v.digits}`, password: v.password }))}>
      <FieldLabel>{t('auth.phone')}</FieldLabel>
      <Controller name="digits" control={form.control} render={({ field }) => <PhoneInput {...field} />} />
      <FieldError>{errors.digits && t('auth.invalidPhone')}</FieldError>

      <div className="mt-4 flex items-baseline justify-between">
        <FieldLabel>{t('auth.password')}</FieldLabel>
        <button type="button" onClick={() => onForgot(form.getValues('digits'))} className="text-xs font-medium text-brand-text">
          {t('auth.forgot')}
        </button>
      </div>
      <Controller
        name="password"
        control={form.control}
        render={({ field }) => <PasswordInput {...field} autoComplete="current-password" />}
      />
      <FieldError>{errors.password && t('common.required')}</FieldError>

      <FormAlert message={inlineError(login.error, t, ['PASSWORD_NOT_SET', 'USER_NOT_FOUND'])} shakeKey={login.submittedAt} />

      <Button block color="primary" size="large" type="submit" loading={login.isPending} className="!mt-5">
        {t('auth.signIn')}
      </Button>
    </form>
  )
}

/** Регистрация после подтверждения номера: имя, фамилия, пароль */
export function DetailsForm({
  ticket,
  inviteCode,
  onSuccess,
  onExpired,
}: {
  ticket: string
  inviteCode?: string
  onSuccess: (res: AuthResponse) => void
  onExpired: (message: string) => void
}) {
  const { t } = useTranslation()
  const form = useForm({
    resolver: zodResolver(z.object({ firstName: name, lastName: name, password })),
    defaultValues: { firstName: '', lastName: '', password: '' },
  })

  const register = useMutation({
    mutationFn: api.register,
    onSuccess,
    onError: (e) => {
      if (errorCode(e) === 'SESSION_EXPIRED') onExpired(errorMessage(e, t))
    },
  })
  useClearOnEdit(form, register.reset)

  const { errors } = form.formState
  return (
    <form onSubmit={form.handleSubmit((v) => register.mutate({ ...v, ticket, inviteCode }))}>
      <p className="font-semibold text-ink">{t('auth.registerTitle')}</p>
      <p className="text-sm text-muted">{t('auth.registerSubtitle')}</p>
      {(['firstName', 'lastName'] as const).map((key) => (
        <div key={key} className="mt-4">
          <FieldLabel>{t(`auth.${key}`)}</FieldLabel>
          <Controller
            name={key}
            control={form.control}
            render={({ field }) => (
              <TextInput {...field} autoComplete={key === 'firstName' ? 'given-name' : 'family-name'} />
            )}
          />
          <FieldError>{errors[key] && t('common.required')}</FieldError>
        </div>
      ))}
      <div className="mt-4">
        <FieldLabel>{t('auth.password')}</FieldLabel>
        <Controller
          name="password"
          control={form.control}
          render={({ field }) => <PasswordInput {...field} autoComplete="new-password" />}
        />
        <p className={`mt-1 text-xs ${errors.password ? 'text-danger' : 'text-muted'}`}>{t('auth.passwordHint')}</p>
      </div>

      <FormAlert message={inlineError(register.error, t, ['SESSION_EXPIRED'])} shakeKey={register.submittedAt} />

      <Button block color="primary" size="large" type="submit" loading={register.isPending} className="!mt-6">
        {t('auth.finish')}
      </Button>
    </form>
  )
}

/** Новый пароль после подтверждения номера */
export function NewPasswordForm({
  ticket,
  onSuccess,
  onExpired,
}: {
  ticket: string
  onSuccess: (res: AuthResponse) => void
  onExpired: (message: string) => void
}) {
  const { t } = useTranslation()
  const form = useForm({ resolver: zodResolver(z.object({ password })), defaultValues: { password: '' } })

  const reset = useMutation({
    mutationFn: api.resetPassword,
    onSuccess,
    onError: (e) => {
      if (errorCode(e) === 'SESSION_EXPIRED') onExpired(errorMessage(e, t))
    },
  })
  useClearOnEdit(form, reset.reset)

  return (
    <form onSubmit={form.handleSubmit((v) => reset.mutate({ ...v, ticket }))}>
      <FieldLabel>{t('auth.newPassword')}</FieldLabel>
      <Controller
        name="password"
        control={form.control}
        render={({ field }) => <PasswordInput {...field} autoComplete="new-password" />}
      />
      <p className={`mt-1 text-xs ${form.formState.errors.password ? 'text-danger' : 'text-muted'}`}>
        {t('auth.passwordHint')}
      </p>

      <FormAlert message={inlineError(reset.error, t, ['SESSION_EXPIRED'])} shakeKey={reset.submittedAt} />

      <Button block color="primary" size="large" type="submit" loading={reset.isPending} className="!mt-5">
        {t('auth.savePassword')}
      </Button>
    </form>
  )
}
