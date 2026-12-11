'use client'

import { useEffect } from 'react'
import { Button, Popup, Toast } from 'antd-mobile'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { useChangePassword } from '@/lib/queries'
import { errorCode, errorMessage } from '@/lib/errors'
import { FieldError, FieldLabel, PasswordInput } from '@/components/auth/fields'

const schema = z
  .object({
    currentPassword: z.string().min(1),
    newPassword: z.string().min(6).max(72),
    confirm: z.string(),
  })
  .refine((v) => v.newPassword === v.confirm, { path: ['confirm'], message: 'mismatch' })
type Values = z.infer<typeof schema>

const empty: Values = { currentPassword: '', newPassword: '', confirm: '' }

export default function ChangePasswordPopup({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const change = useChangePassword()
  const { control, handleSubmit, reset, setError, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: empty,
  })
  const { errors } = formState

  useEffect(() => {
    if (visible) reset(empty)
  }, [visible, reset])

  const onSubmit = ({ currentPassword, newPassword }: Values) =>
    change.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          Toast.show({ icon: 'success', content: t('profile.passwordChanged') })
          onClose()
        },
        onError: (e) =>
          errorCode(e) === 'WRONG_PASSWORD'
            ? setError('currentPassword', { message: t('errors.WRONG_PASSWORD') }, { shouldFocus: true })
            : Toast.show({ icon: 'fail', content: errorMessage(e, t) }),
      },
    )

  return (
    <Popup visible={visible} onMaskClick={onClose} onClose={onClose} bodyClassName="!rounded-t-3xl !bg-surface">
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="flex max-h-[90dvh] flex-col gap-4 overflow-y-auto p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
      >
        <div className="mx-auto h-1 w-10 rounded-full bg-line" />
        <p className="text-center font-display text-lg font-bold text-ink">{t('profile.changePassword')}</p>

        <div>
          <FieldLabel>{t('profile.currentPassword')}</FieldLabel>
          <Controller
            name="currentPassword"
            control={control}
            render={({ field }) => <PasswordInput value={field.value} onChange={field.onChange} autoComplete="current-password" />}
          />
          <FieldError>{errors.currentPassword &&
              (errors.currentPassword.type === 'manual' ? errors.currentPassword.message : t('common.required'))}</FieldError>
        </div>

        <div>
          <FieldLabel>{t('auth.newPassword')}</FieldLabel>
          <Controller
            name="newPassword"
            control={control}
            render={({ field }) => <PasswordInput value={field.value} onChange={field.onChange} autoComplete="new-password" />}
          />
          <p className={`mt-1 text-xs ${errors.newPassword ? 'text-danger' : 'text-muted'}`}>{t('auth.passwordHint')}</p>
        </div>

        <div>
          <FieldLabel>{t('profile.confirmPassword')}</FieldLabel>
          <Controller
            name="confirm"
            control={control}
            render={({ field }) => <PasswordInput value={field.value} onChange={field.onChange} autoComplete="new-password" />}
          />
          <FieldError>{errors.confirm && t('profile.passwordsMismatch')}</FieldError>
        </div>

        <Button block color="primary" size="large" type="submit" loading={change.isPending} className="!rounded-xl">
          {t('common.save')}
        </Button>
      </form>
    </Popup>
  )
}
