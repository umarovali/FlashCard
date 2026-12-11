'use client'

import { Suspense, useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { AnimatePresence, motion } from 'motion/react'
import { ImageViewer, TextArea, Toast } from 'antd-mobile'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import imageCompression from 'browser-image-compression'
import { useTranslation } from 'react-i18next'
import type { IconType } from 'react-icons'
import { FiCheck, FiPlus, FiX } from 'react-icons/fi'
import { PiBug, PiChatCircleText, PiLightbulb, PiPaperPlaneTilt, PiTelegramLogo } from 'react-icons/pi'
import { useSendFeedback } from '@/lib/queries'
import { errorMessage } from '@/lib/errors'
import { useSettings } from '@/store/settings'
import { useLanguage } from '@/hooks/useLanguage'
import { PageHeader } from '@/components/shared/ui'

const TYPES = ['bug', 'idea', 'question'] as const
type FeedbackType = (typeof TYPES)[number]
const TYPE_ICONS: Record<FeedbackType, IconType> = { bug: PiBug, idea: PiLightbulb, question: PiChatCircleText }
const MAX_PHOTOS = 5

const schema = z.object({ type: z.enum(TYPES), text: z.string().trim().min(3).max(2000) })
type Values = z.infer<typeof schema>

interface Photo {
  id: string
  file: File
  url: string
}

export default function FeedbackPage() {
  const { t } = useTranslation()
  return (
    <>
      <PageHeader title={t('profile.contact')} back="/profile" />
      <Suspense>
        <FeedbackForm />
      </Suspense>
    </>
  )
}

function FeedbackForm() {
  const { t } = useTranslation()
  const search = useSearchParams()
  const { lang } = useLanguage()
  const skin = useSettings((s) => s.cardSkin)
  const send = useSendFeedback()
  const inputRef = useRef<HTMLInputElement>(null)
  const [photos, setPhotos] = useState<Photo[]>([])
  const [preparing, setPreparing] = useState(false)
  const [sent, setSent] = useState(false)

  const initialType = TYPES.find((x) => x === search.get('type')) ?? 'bug'
  const { control, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { type: initialType, text: '' },
  })
  const type = useWatch({ control, name: 'type' })
  const busy = preparing || send.isPending

  // Освобождаем память от превью, когда уходим со страницы
  const urls = useRef(new Set<string>())
  useEffect(() => {
    const all = urls.current
    return () => all.forEach((url) => URL.revokeObjectURL(url))
  }, [])

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []).slice(0, MAX_PHOTOS - photos.length)
    e.target.value = ''
    if (Array.from(e.target.files ?? []).length > files.length) Toast.show({ content: t('feedback.maxPhotos', { count: MAX_PHOTOS }) })
    const added = files.map((file) => ({ id: `${file.name}-${file.lastModified}-${Math.random()}`, file, url: URL.createObjectURL(file) }))
    added.forEach((p) => urls.current.add(p.url))
    setPhotos((prev) => [...prev, ...added])
  }

  const removePhoto = (id: string) =>
    setPhotos((prev) => {
      const photo = prev.find((p) => p.id === id)
      if (photo) {
        URL.revokeObjectURL(photo.url)
        urls.current.delete(photo.url)
      }
      return prev.filter((p) => p.id !== id)
    })

  const onSubmit = async (values: Values) => {
    if (busy) return
    setPreparing(true)
    // Скриншоты с телефона бывают по 5–10 МБ — сжимаем до ~1 МБ
    const files = await Promise.all(
      photos.map((p) => imageCompression(p.file, { maxSizeMB: 1, maxWidthOrHeight: 1600, useWebWorker: true, fileType: 'image/jpeg' }).catch(() => p.file)),
    ).finally(() => setPreparing(false))

    const form = new FormData()
    form.append('type', values.type)
    form.append('text', values.text)
    form.append('context', `UI ${lang.toUpperCase()} · ${skin} · ${window.innerWidth}×${window.innerHeight}`)
    files.forEach((file, i) => form.append('images', file, `photo-${i + 1}.jpg`))

    send.mutate(form, {
      onSuccess: () => setSent(true),
      onError: (e) => Toast.show({ icon: 'fail', content: errorMessage(e, t), duration: 3500 }),
    })
  }

  if (sent) return <Sent />

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 px-4 pb-4">
      <div className="glass flex items-center gap-3 rounded-2xl p-4">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#229ED9] text-white">
          <PiTelegramLogo size={24} />
        </span>
        <p className="text-sm leading-relaxed text-muted">{t('feedback.intro')}</p>
      </div>

      {/* Что за сообщение */}
      <Controller
        name="type"
        control={control}
        render={({ field }) => (
          <div className="grid grid-cols-3 gap-2.5">
            {TYPES.map((value) => {
              const Icon = TYPE_ICONS[value]
              const active = field.value === value
              return (
                <motion.button
                  key={value}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  onClick={() => field.onChange(value)}
                  aria-pressed={active}
                  className={`relative flex flex-col items-center gap-1.5 rounded-2xl px-2 py-3.5 text-sm font-medium transition-colors ${
                    active ? 'text-white' : 'glass text-ink'
                  }`}
                >
                  {active && <motion.span layoutId="feedback-type" className="bg-hero absolute inset-0 rounded-2xl" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
                  <Icon size={24} className={`relative ${active ? '' : 'text-brand-text'}`} />
                  <span className="relative">{t(`feedback.type.${value}`)}</span>
                </motion.button>
              )
            })}
          </div>
        )}
      />

      {/* Текст */}
      <div className="glass rounded-2xl p-4">
        <label className="text-sm font-semibold text-ink">{t(`feedback.textLabel.${type}`)}</label>
        <Controller
          name="text"
          control={control}
          render={({ field }) => (
            <div className="mt-2 rounded-xl border border-line bg-surface-2 px-3 py-2.5">
              <TextArea
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                placeholder={t(`feedback.placeholder.${type}`)}
                autoSize={{ minRows: 4, maxRows: 10 }}
                maxLength={2000}
                showCount
              />
            </div>
          )}
        />
        {formState.errors.text && <p className="mt-1.5 text-xs text-danger">{t('feedback.textRequired')}</p>}
      </div>

      {/* Фото */}
      <div className="glass rounded-2xl p-4">
        <p className="text-sm font-semibold text-ink">{t('feedback.photos', { count: MAX_PHOTOS })}</p>
        <p className="mt-0.5 text-xs text-muted">{t('feedback.photosHint')}</p>
        <div className="mt-3 grid grid-cols-4 gap-2.5">
          <AnimatePresence initial={false}>
            {photos.map((photo, i) => (
              <motion.div
                key={photo.id}
                layout
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                className="relative aspect-square"
              >
                <button
                  type="button"
                  onClick={() => ImageViewer.Multi.show({ images: photos.map((p) => p.url), defaultIndex: i })}
                  className="h-full w-full overflow-hidden rounded-xl"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.url} alt="" className="h-full w-full object-cover" />
                </button>
                <button
                  type="button"
                  onClick={() => removePhoto(photo.id)}
                  aria-label={t('common.delete')}
                  className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-ink text-surface shadow ring-2 ring-surface"
                >
                  <FiX size={13} />
                </button>
              </motion.div>
            ))}
          </AnimatePresence>
          {photos.length < MAX_PHOTOS && (
            <motion.button
              layout
              type="button"
              whileTap={{ scale: 0.93 }}
              onClick={() => inputRef.current?.click()}
              aria-label={t('feedback.addPhoto')}
              className="flex aspect-square flex-col items-center justify-center gap-0.5 rounded-xl border-2 border-dashed border-brand-text/30 text-brand-text"
            >
              <FiPlus size={20} />
              <span className="text-[10px] font-medium">
                {photos.length}/{MAX_PHOTOS}
              </span>
            </motion.button>
          )}
        </div>
        <input ref={inputRef} type="file" accept="image/*" multiple hidden onChange={onPick} />
      </div>

      <motion.button
        type="submit"
        whileTap={{ scale: 0.98 }}
        disabled={busy}
        className="bg-hero flex items-center justify-center gap-2 rounded-2xl py-3.5 font-semibold text-white disabled:opacity-70"
      >
        {busy ? (
          <motion.span animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1, ease: 'linear' }} className="h-5 w-5 rounded-full border-2 border-white/40 border-t-white" />
        ) : (
          <PiPaperPlaneTilt size={20} />
        )}
        {t(busy ? 'feedback.sending' : 'feedback.send')}
      </motion.button>
    </form>
  )
}

/** Отправлено: галочка рисуется, текст всплывает */
function Sent() {
  const { t } = useTranslation()
  return (
    <div className="flex flex-col items-center px-8 pt-16 text-center">
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 15 }}
        className="bg-hero flex h-24 w-24 items-center justify-center rounded-full text-white"
      >
        <motion.span initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 0.25 }}>
          <FiCheck size={46} strokeWidth={3} />
        </motion.span>
      </motion.div>
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35 }}>
        <h2 className="mt-6 font-display text-2xl font-bold text-ink">{t('feedback.thanks')}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">{t('feedback.thanksText')}</p>
        <Link href="/profile" className="bg-hero mt-8 inline-block rounded-2xl px-8 py-3 font-semibold text-white">
          {t('feedback.backToProfile')}
        </Link>
      </motion.div>
    </div>
  )
}
