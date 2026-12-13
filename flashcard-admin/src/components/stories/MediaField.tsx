'use client'
/* eslint-disable @next/next/no-img-element -- превью файлов из Vercel Blob / по ссылке */

import { useRef, useState } from 'react'
import { App, Button, Input, Progress } from 'antd'
import { LinkOutlined, UploadOutlined } from '@ant-design/icons'
import { uploadMedia, type MediaKind } from '@/lib/upload'
import { IMAGE_TYPES, VIDEO_TYPES } from '@/lib/media'

/**
 * Картинка или видео: загрузить файл (из браузера прямо в хранилище) или вставить ссылку.
 * onChange получает адрес и, для видео, длину в секундах.
 */
export default function MediaField({
  kind,
  value,
  onChange,
  hint,
}: {
  kind: MediaKind
  value: string
  onChange: (url: string, duration?: number) => void
  hint?: string
}) {
  const { message } = App.useApp()
  const input = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [linkMode, setLinkMode] = useState(false)

  const pick = async (file: File | undefined) => {
    if (!file) return
    setProgress(0)
    try {
      const { url, duration } = await uploadMedia(file, kind, setProgress)
      onChange(url, duration)
    } catch (error) {
      void message.error((error as Error).message, 8)
    } finally {
      setProgress(null)
      if (input.current) input.current.value = ''
    }
  }

  // Ссылка на видео: длину узнаём сами, как при загрузке
  const pasteLink = (url: string) => {
    const link = url.trim()
    if (kind !== 'video' || !link) return onChange(link)
    const video = document.createElement('video')
    video.preload = 'metadata'
    video.onloadedmetadata = () => onChange(link, Math.max(2, Math.ceil(video.duration)))
    video.onerror = () => onChange(link)
    video.src = link
  }

  return (
    <div className="flex items-start gap-3">
      <div className="flex h-[96px] w-[64px] shrink-0 items-center justify-center overflow-hidden rounded-xl bg-[var(--grid)] text-[11px] text-[var(--ink-2)]">
        {value ? (
          kind === 'image' ? (
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            <video src={value} muted playsInline preload="metadata" className="h-full w-full object-cover" />
          )
        ) : kind === 'image' ? (
          'нет фото'
        ) : (
          'нет видео'
        )}
      </div>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap gap-2">
          <Button icon={<UploadOutlined />} loading={progress !== null} onClick={() => input.current?.click()}>
            {value ? 'Заменить' : kind === 'image' ? 'Загрузить картинку' : 'Загрузить видео'}
          </Button>
          <Button icon={<LinkOutlined />} type={linkMode ? 'primary' : 'default'} ghost={linkMode} onClick={() => setLinkMode(!linkMode)}>
            Ссылка
          </Button>
        </div>
        {progress !== null && <Progress percent={progress} size="small" />}
        {linkMode && (
          <Input
            defaultValue={value}
            placeholder="https://…"
            allowClear
            onBlur={(e) => pasteLink(e.target.value)}
            onPressEnter={(e) => pasteLink(e.currentTarget.value)}
          />
        )}
        <div className="text-[12px] text-[var(--ink-2)]">
          {hint ?? (kind === 'image' ? 'JPG, PNG или WebP до 5 МБ' : 'Вертикальное MP4 до 60 секунд и 20 МБ')}
        </div>
      </div>
      <input
        ref={input}
        type="file"
        hidden
        accept={(kind === 'image' ? IMAGE_TYPES : VIDEO_TYPES).join(',')}
        onChange={(e) => void pick(e.target.files?.[0])}
      />
    </div>
  )
}
