'use client'
/* eslint-disable @next/next/no-img-element -- файлы историй уже лежат в Vercel Blob; next/image тратил бы ещё и лимит оптимизации Vercel */

import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { SpinLoading } from 'antd-mobile'
import { FiVolume2, FiVolumeX, FiWifi, FiX } from 'react-icons/fi'
import { useStoryEvent } from '@/lib/queries'
import type { Story, StorySlide } from '@/lib/types'

/** Сколько показывать слайд без видео: картинка — 5 с, текст — по длине, но 5–12 с */
function slideMs(slide: StorySlide) {
  if (slide.duration) return slide.duration * 1000
  if (slide.type === 'text') return Math.min(12_000, Math.max(5_000, 4_000 + slide.text.length * 50))
  return 5_000
}

/** Нажатие короче этого — «листать», дольше — «держать» (пауза) */
const HOLD_MS = 180
const SWIPE_PX = 60

/**
 * Полноэкранные истории. Тап справа — дальше, слева — назад, удержание — пауза,
 * свайп вниз — закрыть, свайп влево/вправо — следующая/предыдущая история.
 * Кнопка «назад» телефона тоже закрывает (запись в истории браузера).
 */
export default function StoryViewer({ stories, startIndex, onClose }: { stories: Story[]; startIndex: number; onClose: () => void }) {
  const { t } = useTranslation()
  const router = useRouter()
  const event = useStoryEvent()
  const [index, setIndex] = useState(startIndex)
  const [slide, setSlide] = useState(0)
  // Перезапуск слайда «назад» на самом первом слайде
  const [restart, setRestart] = useState(0)
  const [held, setHeld] = useState(false)
  const [hidden, setHidden] = useState(false)
  const [muted, setMuted] = useState(false)
  const needMute = useCallback(() => setMuted(true), [])
  const fill = useRef<HTMLSpanElement>(null)
  const story = stories[index]
  const current = story.slides[slide]
  const paused = held || hidden

  // Отметка «открыл» — один раз на историю (повтор безвреден: сервер запоминает первый раз)
  const mark = event.mutate
  useEffect(() => {
    mark({ id: story.id, event: 'open' })
  }, [story.id, mark])

  // Закрытие кнопкой «назад»: своя запись в истории браузера с тем же адресом
  const closedByBack = useRef(false)
  const onCloseRef = useRef(onClose)
  useEffect(() => {
    onCloseRef.current = onClose
  })
  useEffect(() => {
    // Копируем состояние Next (дерево страницы), иначе «назад» на эту запись перезагрузит страницу
    if (!window.history.state?.flashcardStory) window.history.pushState({ ...window.history.state, flashcardStory: true }, '')
    const onPop = () => {
      closedByBack.current = true
      onCloseRef.current()
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  const close = () => {
    if (!closedByBack.current && window.history.state?.flashcardStory) window.history.back()
    else onClose()
  }

  // Страница под историями не прокручивается; вкладка в фоне — пауза
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onVisibility = () => setHidden(document.hidden)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      document.body.style.overflow = prev
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  // Следующую картинку грузим заранее — переход без белой паузы
  useEffect(() => {
    const next = story.slides[slide + 1] ?? stories[index + 1]?.slides[0]
    if (next?.type === 'image') new Image().src = next.url
  }, [stories, story, index, slide])

  const toStory = (i: number) => {
    if (i < 0) return setRestart((r) => r + 1)
    if (i >= stories.length) return close()
    setIndex(i)
    setSlide(0)
  }
  const next = () => {
    if (slide < story.slides.length - 1) return setSlide(slide + 1)
    mark({ id: story.id, event: 'complete' })
    toStory(index + 1)
  }
  const prev = () => {
    if (slide > 0) return setSlide(slide - 1)
    toStory(index - 1)
  }

  // Клавиатура (компьютер): Esc, стрелки
  const keys = useRef({ close, next, prev })
  useEffect(() => {
    keys.current = { close, next, prev }
  })
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') keys.current.close()
      if (e.key === 'ArrowRight') keys.current.next()
      if (e.key === 'ArrowLeft') keys.current.prev()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Жесты: тап, удержание, свайпы
  const touch = useRef<{ x: number; y: number; timer: ReturnType<typeof setTimeout>; held: boolean } | null>(null)
  const onPointerDown = (e: React.PointerEvent) => {
    const timer = setTimeout(() => {
      if (touch.current) touch.current.held = true
      setHeld(true)
    }, HOLD_MS)
    touch.current = { x: e.clientX, y: e.clientY, timer, held: false }
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const t = touch.current
    touch.current = null
    setHeld(false)
    if (!t) return
    clearTimeout(t.timer)
    const dx = e.clientX - t.x
    const dy = e.clientY - t.y
    if (dy > SWIPE_PX * 1.3 && dy > Math.abs(dx)) return close()
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy)) return toStory(dx < 0 ? index + 1 : index - 1)
    if (t.held) return
    const { left, width } = e.currentTarget.getBoundingClientRect()
    if (e.clientX - left < width * 0.3) prev()
    else next()
  }
  const onPointerCancel = () => {
    if (touch.current) clearTimeout(touch.current.timer)
    touch.current = null
    setHeld(false)
  }
  // Кнопки поверх истории не должны листать её
  const stop = (e: React.PointerEvent) => e.stopPropagation()

  const openButton = () => {
    const url = story.buttonUrl
    if (!url) return
    mark({ id: story.id, event: 'click' })
    if (url.startsWith('/')) {
      // Заменяем запись истории (а не назад + вперёд): «назад» со страницы вернёт на главную
      onClose()
      router.replace(url)
    } else {
      window.open(url, '_blank', 'noopener,noreferrer')
    }
  }

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal
      aria-label={story.title}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.18 }}
      className="fixed inset-0 z-[1100] bg-black"
    >
      <div
        className="relative mx-auto h-full max-w-[480px] touch-none select-none overflow-hidden"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
        onContextMenu={(e) => e.preventDefault()}
      >
        <SlideView
          key={`${story.id}-${slide}-${restart}`}
          slide={current}
          paused={paused}
          muted={muted}
          fill={fill}
          onDone={next}
          onNeedMute={needMute}
        />

        {/* Верх: полоски слайдов, обложка, название, закрыть */}
        <div className="pointer-events-none absolute inset-x-0 top-0 bg-linear-to-b from-black/50 to-transparent px-3 pb-8 pt-[calc(0.6rem+env(safe-area-inset-top))]">
          {/* key — новая история начинает с пустых полосок */}
          <div key={story.id} className="flex gap-1">
            {story.slides.map((_, i) => (
              <span key={i} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/35">
                <span
                  ref={i === slide ? fill : undefined}
                  className="block h-full origin-left rounded-full bg-white"
                  style={{ transform: `scaleX(${i < slide ? 1 : 0})` }}
                />
              </span>
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2.5">
            <img src={story.cover} alt="" className="h-8 w-8 rounded-[10px] object-cover" />
            <span className="min-w-0 flex-1 truncate text-[15px] font-semibold text-white">{story.title}</span>
            {current.type === 'video' && (
              <button
                onPointerDown={stop}
                onPointerUp={stop}
                onClick={() => setMuted(!muted)}
                aria-label={muted ? t('stories.soundOn') : t('stories.soundOff')}
                className="pointer-events-auto flex h-9 w-9 items-center justify-center rounded-full text-white active:bg-white/15"
              >
                {muted ? <FiVolumeX size={20} /> : <FiVolume2 size={20} />}
              </button>
            )}
            <button
              onPointerDown={stop}
              onPointerUp={stop}
              onClick={close}
              aria-label={t('common.close')}
              className="pointer-events-auto -mr-1 flex h-9 w-9 items-center justify-center rounded-full text-white active:bg-white/15"
            >
              <FiX size={24} />
            </button>
          </div>
        </div>

        {story.buttonText && story.buttonUrl && (
          <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/45 to-transparent px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-10">
            <button
              onPointerDown={stop}
              onPointerUp={stop}
              onClick={openButton}
              className="w-full rounded-2xl bg-white py-3.5 text-[16px] font-semibold text-[#1f1a3d] shadow-lg active:scale-[0.98]"
            >
              {story.buttonText}
            </button>
          </div>
        )}
      </div>
    </motion.div>,
    document.body,
  )
}

/** Один слайд: сам ведёт полоску прогресса (через ref, без перерисовок) и сообщает, когда закончился */
function SlideView({
  slide,
  paused,
  muted,
  fill,
  onDone,
  onNeedMute,
}: {
  slide: StorySlide
  paused: boolean
  muted: boolean
  fill: React.RefObject<HTMLSpanElement | null>
  onDone: () => void
  onNeedMute: () => void
}) {
  const [loaded, setLoaded] = useState(slide.type === 'text')
  // Видео остановилось и ждёт данные (плохой интернет) — показываем загрузку поверх кадра
  const [buffering, setBuffering] = useState(false)
  const video = useRef<HTMLVideoElement>(null)
  const elapsed = useRef(0)
  const done = useRef(onDone)
  useEffect(() => {
    done.current = onDone
  })

  // Картинка и текст: таймер; видео: его собственное время
  useEffect(() => {
    if (paused || !loaded) return
    const total = slideMs(slide)
    const setFill = (p: number) => fill.current?.style.setProperty('transform', `scaleX(${p})`)
    let last = performance.now()
    let raf = 0
    const tick = (now: number) => {
      if (slide.type === 'video') {
        const v = video.current
        if (v?.duration) setFill(v.currentTime / v.duration)
      } else {
        elapsed.current += now - last
        last = now
        const p = Math.min(1, elapsed.current / total)
        setFill(p)
        if (p >= 1) return done.current()
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [paused, loaded, slide, fill])

  // Видео: играем со звуком; если браузер не дал — без звука (кнопка звука вверху)
  useEffect(() => {
    const v = video.current
    if (!v) return
    if (paused) {
      v.pause()
      return
    }
    v.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === 'NotAllowedError' && !v.muted) onNeedMute()
    })
  }, [paused, muted, loaded, onNeedMute])

  return (
    <div className="absolute inset-0 flex items-center justify-center">
      {slide.type === 'text' && (
        <div className="flex h-full w-full items-center justify-center px-8" style={{ backgroundColor: slide.bg }}>
          <div className="pointer-events-none absolute inset-0 bg-linear-to-br from-white/15 via-transparent to-black/25" />
          <p className="relative whitespace-pre-line text-center font-display text-[26px] font-bold leading-snug text-white">{slide.text}</p>
        </div>
      )}
      {slide.type === 'image' && (
        <>
          {/* Размытая копия за картинкой: если пропорции не совпали с экраном, нет чёрных полос */}
          <img src={slide.url} alt="" aria-hidden className="absolute inset-0 h-full w-full scale-110 object-cover opacity-60 blur-2xl" />
          <img
            src={slide.url}
            alt=""
            draggable={false}
            onLoad={() => setLoaded(true)}
            onError={() => setLoaded(true)}
            className="relative max-h-full w-full object-contain"
          />
        </>
      )}
      {slide.type === 'video' && (
        <video
          ref={video}
          src={slide.url}
          playsInline
          muted={muted}
          preload="auto"
          onLoadedData={() => setLoaded(true)}
          onWaiting={() => setBuffering(true)}
          onPlaying={() => setBuffering(false)}
          onEnded={() => done.current()}
          onError={() => done.current()}
          className="h-full w-full object-contain"
        />
      )}
      {(!loaded || buffering) && !paused && <LoadingBadge />}
    </div>
  )
}

/** Загрузка слайда: тёмная подложка (видно и на светлом видео), через 4 с — подсказка про медленный интернет */
function LoadingBadge() {
  const { t } = useTranslation()
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    const id = setTimeout(() => setSlow(true), 4000)
    return () => clearTimeout(id)
  }, [])
  return (
    <div className="pointer-events-none absolute inset-0 flex items-center justify-center px-8" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-3 rounded-3xl bg-black/55 px-6 py-5 text-center text-white backdrop-blur-md">
        <SpinLoading color="white" style={{ '--size': '34px' } as React.CSSProperties} />
        <span className="flex items-center gap-1.5 text-sm font-semibold">
          {slow && <FiWifi size={16} className="shrink-0 animate-pulse" />}
          {slow ? t('stories.slow') : t('stories.loading')}
        </span>
      </div>
    </div>
  )
}
