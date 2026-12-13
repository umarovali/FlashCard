'use client'
/* eslint-disable @next/next/no-img-element -- превью файлов из Vercel Blob / по ссылке */

import type { StorySlide } from '@/lib/types'

/**
 * Как история выглядит у ученика (телефон 9:16): полоски слайдов, обложка, название, слайд, кнопка.
 * Упрощённо — без жестов; листать слайды можно стрелками в редакторе.
 */
export default function StoryPreview({
  title,
  cover,
  slides,
  index,
  buttonText,
}: {
  title: string
  cover: string
  slides: StorySlide[]
  index: number
  buttonText: string | null
}) {
  const slide = slides[index]
  return (
    <div className="relative mx-auto aspect-[9/16] w-[270px] overflow-hidden rounded-[28px] border-[6px] border-[#1f1a3d] bg-black shadow-xl">
      {slide?.type === 'text' && (
        <div className="absolute inset-0 flex items-center justify-center px-6" style={{ backgroundColor: slide.bg }}>
          <div className="absolute inset-0 bg-linear-to-br from-white/15 via-transparent to-black/25" />
          <p className="relative text-center text-[18px] leading-snug font-bold whitespace-pre-line text-white">{slide.text || 'Текст слайда'}</p>
        </div>
      )}
      {slide?.type === 'image' && slide.url && (
        <>
          <img src={slide.url} alt="" className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-xl" />
          <img src={slide.url} alt="" className="absolute inset-0 m-auto max-h-full w-full object-contain" />
        </>
      )}
      {slide?.type === 'video' && slide.url && (
        <video key={slide.url} src={slide.url} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-contain" />
      )}
      {(!slide || (slide.type !== 'text' && !slide.url)) && (
        <div className="absolute inset-0 flex items-center justify-center text-[13px] text-white/60">Нет файла</div>
      )}

      <div className="absolute inset-x-0 top-0 bg-linear-to-b from-black/50 to-transparent px-2.5 pt-2.5 pb-6">
        <div className="flex gap-1">
          {slides.map((_, i) => (
            <span key={i} className={`h-[3px] flex-1 rounded-full ${i <= index ? 'bg-white' : 'bg-white/35'}`} />
          ))}
        </div>
        <div className="mt-2 flex items-center gap-2">
          {cover ? <img src={cover} alt="" className="h-6 w-6 rounded-[7px] object-cover" /> : <span className="h-6 w-6 rounded-[7px] bg-white/30" />}
          <span className="truncate text-[12px] font-semibold text-white">{title || 'Название'}</span>
          <span className="ml-auto text-[18px] leading-none text-white">×</span>
        </div>
      </div>

      {buttonText && (
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/45 to-transparent px-3 pt-8 pb-3">
          <div className="rounded-xl bg-white py-2.5 text-center text-[13px] font-semibold text-[#1f1a3d]">{buttonText}</div>
        </div>
      )}
    </div>
  )
}
