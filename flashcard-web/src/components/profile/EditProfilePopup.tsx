'use client'

import { useEffect, useRef, useState } from 'react'
import { ActionSheet, Button, ImageViewer, Input, Popup, SpinLoading, Toast } from 'antd-mobile'
import { AnimatePresence, motion } from 'motion/react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import imageCompression from 'browser-image-compression'
import { FiCamera, FiChevronRight, FiKey, FiLock } from 'react-icons/fi'
import { useRemoveAvatar, useUpdateMe, useUploadAvatar } from '@/lib/queries'
import { errorMessage } from '@/lib/errors'
import { formatPhone } from '@/lib/format'
import type { User } from '@/lib/types'
import Avatar from '@/components/shared/Avatar'
import ImageEditor from '@/components/shared/ImageEditor'
import ChangePasswordPopup from './ChangePasswordPopup'

const schema = z.object({
  firstName: z.string().trim().min(1).max(50),
  lastName: z.string().trim().min(1).max(50),
})
type Values = z.infer<typeof schema>

/** Фото профиля: нажали — выбрать новое (с обрезкой в круг); если фото уже есть — ещё «посмотреть» и «удалить» */
function AvatarPicker({ user }: { user: User }) {
  const { t } = useTranslation()
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)
  const upload = useUploadAvatar()
  const remove = useRemoveAvatar()
  const [editing, setEditing] = useState<File | null>(null)
  const [compressing, setCompressing] = useState(false)
  const busy = upload.isPending || remove.isPending || compressing

  const onError = (e: unknown) => Toast.show({ icon: 'fail', content: errorMessage(e, t) })

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = '' // чтобы можно было выбрать то же фото повторно
    if (file) setEditing(file)
  }

  const onEdited = async (file: File) => {
    setEditing(null)
    // Аватар маленький — незачем гнать на сервер 10 МБ с камеры
    setCompressing(true)
    const compressed = await imageCompression(file, {
      maxSizeMB: 0.5,
      maxWidthOrHeight: 768,
      useWebWorker: true,
      fileType: 'image/jpeg',
    })
      .catch(() => file)
      .finally(() => setCompressing(false))

    const form = new FormData()
    form.append('image', compressed, 'avatar.jpg')
    upload.mutate(form, {
      onSuccess: () => Toast.show({ icon: 'success', content: t('profile.photoUpdated') }),
      onError,
    })
  }

  // Камеру и галерею даём отдельными пунктами: Android Chrome для обычного <input accept="image/*">
  // часто открывает только галерею, без камеры (в iPhone камера есть в системном меню)
  const onTap = () => {
    if (busy) return
    const sheet = ActionSheet.show({
      cancelText: t('common.cancel'),
      actions: [
        ...(user.avatar ? [{ key: 'view', text: t('profile.viewPhoto') }] : []),
        { key: 'camera', text: t('profile.takePhoto') },
        { key: 'gallery', text: t('profile.fromGallery') },
        ...(user.avatar ? [{ key: 'remove', text: t('profile.removePhoto'), danger: true }] : []),
      ],
      onAction: (action) => {
        sheet.close()
        if (action.key === 'view') ImageViewer.show({ image: user.avatar! })
        else if (action.key === 'camera') cameraRef.current?.click()
        else if (action.key === 'gallery') galleryRef.current?.click()
        else remove.mutate(undefined, { onError })
      },
    })
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <motion.button
        type="button"
        onClick={onTap}
        whileTap={{ scale: 0.95 }}
        aria-label={t('profile.changePhoto')}
        className="relative"
      >
        <Avatar user={user} className="h-24 w-24 rounded-[28px] shadow-lg ring-4 ring-brand-soft" textClassName="text-3xl" />
        <AnimatePresence>
          {busy && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 flex items-center justify-center rounded-[28px] bg-black/40 backdrop-blur-[2px]"
            >
              <SpinLoading color="white" style={{ '--size': '28px' }} />
            </motion.div>
          )}
        </AnimatePresence>
        <span className="bg-hero absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full text-white shadow-md ring-[3px] ring-surface">
          <FiCamera size={15} />
        </span>
      </motion.button>
      <button type="button" onClick={onTap} disabled={busy} className="text-sm font-medium text-brand-text">
        {t('profile.changePhoto')}
      </button>
      <input ref={cameraRef} type="file" accept="image/*" capture="user" hidden onChange={onPick} />
      <input ref={galleryRef} type="file" accept="image/*" hidden onChange={onPick} />
      <ImageEditor file={editing} aspect={1} round onCancel={() => setEditing(null)} onDone={onEdited} />
    </div>
  )
}

export default function EditProfilePopup({ user, visible, onClose }: { user: User; visible: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const update = useUpdateMe()
  const [changingPassword, setChangingPassword] = useState(false)
  const { control, handleSubmit, reset, formState } = useForm<Values>({ resolver: zodResolver(schema) })

  // Сбрасываем форму только при открытии: иначе смена фото (новый user) стёрла бы введённое имя
  useEffect(() => {
    if (visible) reset({ firstName: user.firstName, lastName: user.lastName })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, reset])

  const onSubmit = (v: Values) =>
    update.mutate(v, {
      onSuccess: () => {
        Toast.show({ icon: 'success', content: t('common.saved') })
        onClose()
      },
      onError: (e) => Toast.show({ icon: 'fail', content: errorMessage(e, t) }),
    })

  return (
    <>
      <Popup visible={visible} onMaskClick={onClose} onClose={onClose} bodyClassName="!rounded-t-3xl !bg-surface">
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="flex max-h-[90dvh] flex-col gap-4 overflow-y-auto p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
        >
          <div className="mx-auto h-1 w-10 rounded-full bg-line" />
          <p className="text-center font-display text-lg font-bold text-ink">{t('profile.editProfile')}</p>

          <AvatarPicker user={user} />

          {(['firstName', 'lastName'] as const).map((name) => (
            <div key={name}>
              <label className="text-xs text-muted">{t(`profile.${name}`)}</label>
              <Controller
                name={name}
                control={control}
                render={({ field }) => (
                  <div className="mt-1 rounded-xl border border-line bg-surface-2 px-3 py-2.5">
                    <Input value={field.value} onChange={field.onChange} onBlur={field.onBlur} maxLength={50} clearable />
                  </div>
                )}
              />
              {formState.errors[name] && <p className="mt-1 text-xs text-danger">{t('common.required')}</p>}
            </div>
          ))}

          <div>
            <label className="text-xs text-muted">{t('profile.phone')}</label>
            <div className="mt-1 flex items-center justify-between rounded-xl border border-line bg-surface-2 px-3 py-2.5 opacity-70">
              <span className="text-[15px] text-ink">{formatPhone(user.phone)}</span>
              <FiLock className="text-muted" size={15} />
            </div>
            <p className="mt-1 text-xs text-muted">{t('profile.phoneLocked')}</p>
          </div>

          <button
            type="button"
            onClick={() => setChangingPassword(true)}
            className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 px-3 py-3 text-left transition-transform active:scale-[0.98]"
          >
            <span className="bg-hero flex h-8 w-8 items-center justify-center rounded-lg text-white">
              <FiKey size={15} />
            </span>
            <span className="flex-1 text-[15px] font-medium text-ink">{t('profile.changePassword')}</span>
            <FiChevronRight className="text-muted" size={18} />
          </button>

          <Button block color="primary" size="large" type="submit" loading={update.isPending} className="!rounded-xl">
            {t('common.save')}
          </Button>
        </form>
      </Popup>

      <ChangePasswordPopup visible={changingPassword} onClose={() => setChangingPassword(false)} />
    </>
  )
}
