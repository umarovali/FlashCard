'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button, Input, Mask, SpinLoading, Toast } from 'antd-mobile'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import imageCompression from 'browser-image-compression'
import { useTranslation } from 'react-i18next'
import { FiCamera, FiCrop, FiImage, FiRefreshCw, FiSun, FiMaximize, FiList } from 'react-icons/fi'
import { useScan, useScanQuota } from '@/lib/queries'
import { errorCode, errorMessage } from '@/lib/errors'
import { track } from '@/lib/track'
import { FormAlert } from '@/components/auth/fields'
import { AiNote, PageHeader, Section } from '@/components/shared/ui'
import ImageEditor from '@/components/shared/ImageEditor'

const optionalInt = z
  .string()
  .trim()
  .regex(/^\d*$/)
  .transform((v) => (v ? Number(v) : undefined))

const schema = z
  .object({ title: z.string().trim().max(80), rangeFrom: optionalInt, rangeTo: optionalInt })
  .refine((v) => !v.rangeFrom || !v.rangeTo || v.rangeFrom <= v.rangeTo, { path: ['rangeTo'], message: 'range' })

/** Метка снимка: повторное нажатие «Сканировать» с тем же снимком сервер не превратит во второй набор.
 *  crypto.randomUUID есть только на HTTPS, а по IP в локальной сети — нет */
/** Обычно скан идёт 15–40 с. Дольше — значит, сервер повторяет запрос к ИИ из-за сбоя связи */
const SLOW_SCAN_MS = 20_000

const newRequestId = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`

type FormIn = z.input<typeof schema>
type FormOut = z.output<typeof schema>

export default function ScanPage() {
  const { t } = useTranslation()
  const router = useRouter()
  const scan = useScan()
  const { data: quota } = useScanQuota()
  const outOfScans = quota?.remainingToday === 0
  // Почему сканов нет: общий бюджет, личный лимит на тест или только на сегодня
  const limitReason = !outOfScans
    ? undefined
    : quota.totalLimit && quota.used >= quota.totalLimit
      ? 'SCAN_LIMIT_TOTAL'
      : quota.dailyLimit && quota.usedToday >= quota.dailyLimit
        ? 'SCAN_LIMIT_DAILY'
        : 'SCAN_LIMIT_GLOBAL'
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File | null>(null)
  const [requestId, setRequestId] = useState('')
  // Фото, открытое в редакторе (только что выбранное или уже добавленное)
  const [editing, setEditing] = useState<File | null>(null)
  // Сжатие идёт до запроса — всё это время кнопка тоже должна быть заблокирована
  const [compressing, setCompressing] = useState(false)
  const busy = compressing || scan.isPending
  // Скан затянулся — говорим, что всё в порядке и мы пробуем ещё раз, чтобы страницу не закрыли
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    if (!scan.isPending) return
    const id = setTimeout(() => setSlow(true), SLOW_SCAN_MS)
    return () => {
      clearTimeout(id)
      setSlow(false)
    }
  }, [scan.isPending])
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : undefined), [file])

  const { control, handleSubmit, formState } = useForm<FormIn, unknown, FormOut>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', rangeFrom: '', rangeTo: '' },
  })

  // Освобождаем память от превью при смене фото
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview)
    },
    [preview],
  )

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const picked = e.target.files?.[0]
    // Сразу даём обрезать лишнее и повернуть: ИИ читает только нужную часть страницы
    if (picked) setEditing(picked)
    e.target.value = '' // чтобы можно было выбрать то же фото повторно
  }

  const onEdited = (edited: File) => {
    setFile(edited)
    setRequestId(newRequestId())
    setEditing(null)
  }

  const onSubmit = async (values: FormOut) => {
    if (!file) return Toast.show({ content: t('scan.noPhoto') })
    if (busy || outOfScans) return

    // Сжимаем фото на телефоне: 1.5 МБ вместо 5–10 МБ — быстрее загрузка
    setCompressing(true)
    const compressed = await imageCompression(file, {
      maxSizeMB: 1.5,
      maxWidthOrHeight: 2000,
      useWebWorker: true,
      fileType: 'image/jpeg',
    })
      .catch(() => file)
      .finally(() => setCompressing(false))

    const form = new FormData()
    form.append('image', compressed, 'page.jpg')
    form.append('requestId', requestId)
    if (values.title) form.append('title', values.title)
    if (values.rangeFrom) form.append('rangeFrom', String(values.rangeFrom))
    if (values.rangeTo) form.append('rangeTo', String(values.rangeTo))

    scan.mutate(form, {
      onSuccess: (set) => {
        Toast.show({ icon: 'success', content: t('scan.success', { count: set.cards.length }) })
        router.push(`/cards/${set.id}`)
      },
      onError: (e) => {
        const code = errorCode(e)
        if (code?.startsWith('SCAN_LIMIT')) track('scan_limit_hit', { code })
        Toast.show({ icon: 'fail', content: errorMessage(e, t), duration: 3500 })
      },
    })
  }

  const inputBox = 'rounded-xl border border-line bg-surface-2 px-3 py-2.5'

  return (
    <>
      <PageHeader title={t('scan.title')} subtitle={t('scan.subtitle')} />

      <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden onChange={onPick} />
      <input ref={galleryRef} type="file" accept="image/*" hidden onChange={onPick} />

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 px-4">
        {preview ? (
          <div className="glass relative overflow-hidden rounded-2xl">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="" className="max-h-80 w-full object-contain" />
            <div className="absolute bottom-3 right-3 flex gap-2">
              <button
                type="button"
                onClick={() => setEditing(file)}
                className="flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs text-white backdrop-blur"
              >
                <FiCrop /> {t('scan.editPhoto')}
              </button>
              <button
                type="button"
                onClick={() => galleryRef.current?.click()}
                className="flex items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5 text-xs text-white backdrop-blur"
              >
                <FiRefreshCw /> {t('scan.changePhoto')}
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-brand-text/30 bg-[var(--glass)] px-4 py-8 text-center">
            <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-brand-soft text-brand-text">
              <FiCamera size={28} />
            </div>
            <Button color="primary" shape="rounded" onClick={() => cameraRef.current?.click()}>
              <span className="inline-flex items-center gap-2">
                <FiCamera /> {t('scan.takePhoto')}
              </span>
            </Button>
            <button type="button" onClick={() => galleryRef.current?.click()} className="mt-3 flex items-center gap-1.5 text-sm text-brand-text">
              <FiImage /> {t('scan.fromGallery')}
            </button>
          </div>
        )}

        <Section className="p-4">
          <label className="text-sm font-medium text-ink">{t('scan.setTitle')}</label>
          <Controller
            name="title"
            control={control}
            render={({ field }) => (
              <div className={`mt-1.5 ${inputBox}`}>
                <Input {...field} placeholder={t('scan.setTitlePlaceholder')} maxLength={80} clearable />
              </div>
            )}
          />
          <p className="mt-1 text-xs text-muted">{t('scan.setTitleHint')}</p>

          <label className="mt-4 block text-sm font-medium text-ink">{t('scan.range')}</label>
          <p className="text-xs text-muted">{t('scan.rangeHint')}</p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {(['rangeFrom', 'rangeTo'] as const).map((name) => (
              <Controller
                key={name}
                name={name}
                control={control}
                render={({ field }) => (
                  <div className={`flex items-center gap-2 ${inputBox}`}>
                    <span className="text-xs text-muted">{t(name === 'rangeFrom' ? 'scan.from' : 'scan.to')}</span>
                    <Input
                      value={field.value}
                      onChange={(v) => field.onChange(v.replace(/\D/g, '').slice(0, 4))}
                      inputMode="numeric"
                      placeholder={name === 'rangeFrom' ? '1' : '30'}
                    />
                  </div>
                )}
              />
            ))}
          </div>
          {formState.errors.rangeTo && <p className="mt-1 text-xs text-danger">{t('errors.RANGE_INVALID')}</p>}
        </Section>

        {limitReason ? (
          <FormAlert message={t(`errors.${limitReason}`)} tone="info" className="" />
        ) : (
          quota?.remainingToday != null && (
            <p className="-mb-1 text-center text-xs text-muted">
              {t('scan.quotaToday', { count: quota.remainingToday })}
              {quota.totalLimit > 0 && <> · {t('scan.quotaTotal', { used: quota.used, limit: quota.totalLimit })}</>}
            </p>
          )
        )}
        <Button
          block
          color="primary"
          size="large"
          type="submit"
          disabled={!file || busy || outOfScans}
          loading={busy}
          className="!rounded-xl"
        >
          {t('scan.submit')}
        </Button>
        <AiNote />

        <Section title={t('scan.tipsTitle')} className="pb-3">
          {[
            [FiSun, 'scan.tip1'],
            [FiMaximize, 'scan.tip2'],
            [FiList, 'scan.tip3'],
          ].map(([Icon, key]) => {
            const I = Icon as typeof FiSun
            return (
              <p key={key as string} className="flex items-center gap-3 px-4 py-1.5 text-sm text-ink">
                <I className="shrink-0 text-brand-text" /> {t(key as string)}
              </p>
            )
          })}
        </Section>
      </form>

      <Mask visible={busy} opacity={0.75}>
        <div className="flex h-full flex-col items-center justify-center px-10 text-center">
          <SpinLoading color="white" style={{ '--size': '48px' } as React.CSSProperties} />
          <p className="mt-6 font-display text-lg font-semibold text-white">{t('scan.processing')}</p>
          <p className="mt-2 text-sm text-white/70">{t(slow ? 'scan.slowHint' : 'scan.processingHint')}</p>
        </div>
      </Mask>

      <ImageEditor file={editing} onCancel={() => setEditing(null)} onDone={onEdited} />
    </>
  )
}
