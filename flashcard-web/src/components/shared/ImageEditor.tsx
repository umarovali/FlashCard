'use client'

import 'react-advanced-cropper/dist/style.css'
import { useEffect, useRef, useState } from 'react'
import { Popup, SpinLoading } from 'antd-mobile'
import imageCompression from 'browser-image-compression'
import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { CircleStencil, Cropper, RectangleStencil, type CropperRef, type DefaultSize } from 'react-advanced-cropper'
import { PiArrowClockwise, PiArrowCounterClockwise, PiArrowsCounterClockwise, PiFlipHorizontal } from 'react-icons/pi'

type Tool = 'rotateLeft' | 'rotateRight' | 'flip' | 'reset'
const TOOLS: { key: Tool; icon: typeof PiFlipHorizontal }[] = [
  { key: 'rotateLeft', icon: PiArrowCounterClockwise },
  { key: 'rotateRight', icon: PiArrowClockwise },
  { key: 'flip', icon: PiFlipHorizontal },
  { key: 'reset', icon: PiArrowsCounterClockwise },
]

// Для страницы словаря сразу выделяем всё фото — ученик только подрезает края.
// Фото с телефона часто повёрнуто по EXIF (портрет хранится как пейзаж) — тогда стороны меняются местами
const WHOLE_IMAGE: DefaultSize = ({ imageSize, transforms }) =>
  transforms.rotate % 180
    ? { width: imageSize.height, height: imageSize.width }
    : { width: imageSize.width, height: imageSize.height }

/**
 * Фото с телефона — 12–50 Мп (на Android бывает HEIC). В полном размере телефон не может его
 * декодировать и показать в редакторе: оставался чёрный экран. Уменьшаем до размера, который
 * редактор всё равно отдаёт на выходе (2400px), заодно поворот по EXIF «впекается» в пиксели.
 */
const prepareImage = (file: File): Promise<Blob> =>
  imageCompression(file, { maxWidthOrHeight: 2400, maxSizeMB: 5, initialQuality: 0.92, useWebWorker: true, fileType: 'image/jpeg' }).catch(
    () => file,
  )

/**
 * Редактор фото во весь экран: обрезать (рамку можно тянуть за углы и края), повернуть, отразить.
 * aspect — фиксированные пропорции (1 — квадрат для аватара), round — круглая рамка.
 */
export default function ImageEditor({
  file,
  aspect,
  round = false,
  onCancel,
  onDone,
}: {
  file: File | null
  aspect?: number
  round?: boolean
  onCancel: () => void
  onDone: (file: File) => void
}) {
  return (
    <Popup visible={!!file} onClose={onCancel} destroyOnClose bodyClassName="h-dvh !bg-[#0b0a14]" style={{ '--z-index': '1100' }}>
      {file && <Editor file={file} aspect={aspect} round={round} onCancel={onCancel} onDone={onDone} />}
    </Popup>
  )
}

function Editor({ file, aspect, round, onCancel, onDone }: { file: File; aspect?: number; round: boolean; onCancel: () => void; onDone: (file: File) => void }) {
  const { t } = useTranslation()
  const cropper = useRef<CropperRef>(null)
  const [saving, setSaving] = useState(false)
  const [src, setSrc] = useState<string>()
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    let url: string | undefined
    let cancelled = false
    setStatus('loading')
    setSrc(undefined)
    prepareImage(file).then((image) => {
      if (cancelled) return
      url = URL.createObjectURL(image)
      setSrc(url)
    })
    return () => {
      cancelled = true
      if (url) URL.revokeObjectURL(url)
    }
  }, [file])

  const done = () => {
    if (status !== 'ready') return
    const canvas = cropper.current?.getCanvas({ maxWidth: 2400, maxHeight: 2400 })
    if (!canvas) return
    setSaving(true)
    canvas.toBlob(
      (blob) => {
        setSaving(false)
        if (blob) onDone(new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' }))
      },
      'image/jpeg',
      0.92,
    )
  }

  const apply = (tool: Tool) => {
    const c = cropper.current
    if (tool === 'rotateLeft') c?.rotateImage(-90)
    else if (tool === 'rotateRight') c?.rotateImage(90)
    else if (tool === 'flip') c?.flipImage(true)
    else c?.reset()
  }

  return (
    <div className="flex h-full flex-col pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-white">
      <div className="flex items-center justify-between px-4 py-3">
        <button onClick={onCancel} className="rounded-full px-3 py-1.5 text-sm text-white/80 active:bg-white/10">
          {t('common.cancel')}
        </button>
        <p className="font-display text-base font-semibold">{t('editor.title')}</p>
        <button
          onClick={done}
          disabled={saving || status !== 'ready'}
          className="bg-hero flex min-w-[76px] items-center justify-center rounded-full px-4 py-1.5 text-sm font-semibold disabled:opacity-60"
        >
          {saving ? <SpinLoading color="white" style={{ '--size': '16px' }} /> : t('editor.done')}
        </button>
      </div>

      <div className="relative min-h-0 flex-1">
        {src && (
          <Cropper
            ref={cropper}
            src={src}
            className="!h-full !w-full !bg-transparent"
            stencilComponent={round ? CircleStencil : RectangleStencil}
            stencilProps={aspect ? { aspectRatio: aspect } : undefined}
            defaultSize={aspect ? undefined : WHOLE_IMAGE}
            onReady={() => setStatus('ready')}
            onError={() => setStatus('error')}
          />
        )}
        {status !== 'ready' && (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-10 text-center">
            {status === 'loading' ? (
              <>
                <SpinLoading color="white" style={{ '--size': '40px' }} />
                <p className="mt-4 text-sm text-white/70">{t('editor.loading')}</p>
              </>
            ) : (
              <p className="text-sm text-white/80">{t('editor.error')}</p>
            )}
          </div>
        )}
      </div>

      <p className="px-6 pt-3 text-center text-xs text-white/50">{t(aspect ? 'editor.hintAvatar' : 'editor.hint')}</p>
      <div className="flex justify-center gap-3 px-4 py-4">
        {TOOLS.map(({ key, icon: Icon }) => (
          <motion.button
            key={key}
            whileTap={{ scale: 0.88 }}
            onClick={() => apply(key)}
            aria-label={t(`editor.${key}`)}
            className="flex w-16 flex-col items-center gap-1.5 text-[11px] text-white/70"
          >
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10 text-white backdrop-blur">
              <Icon size={22} />
            </span>
            {t(`editor.${key}`)}
          </motion.button>
        ))}
      </div>
    </div>
  )
}
