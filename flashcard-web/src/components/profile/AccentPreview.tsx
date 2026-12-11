'use client'

import { AnimatePresence, motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { GB, US } from 'country-flag-icons/react/3x2'
import type { Accent } from '@/store/settings'

const WORD = 'water'
const EASE = [0.22, 1, 0.36, 1] as const
/** В «water» разница слышна и видна: британцы не произносят r, у американцев t звучит как мягкое d */
const SAMPLE: Record<Accent, { Flag: typeof GB; ipa: string; label: string }> = {
  'en-GB': { Flag: GB, ipa: '/ˈwɔːtə/', label: 'profile.accentGB' },
  'en-US': { Flag: US, ipa: '/ˈwɑːt̬ɚ/', label: 'profile.accentUS' },
}

/**
 * Карточка-пример при смене акцента: слово «water!» выпрыгивает по буквам, рядом
 * транскрипция и «звуковая волна». Без звука тоже понятно, что акцент переключился.
 */
export default function AccentPreview({
  accent,
  playing,
  onReplay,
}: {
  accent: Accent | null
  /** Слово звучит прямо сейчас — «волна» двигается */
  playing: boolean
  /** Нажали на карточку — проговорить ещё раз */
  onReplay: (accent: Accent) => void
}) {
  const { t } = useTranslation()

  return (
    <AnimatePresence initial={false}>
      {accent && (
        <motion.div
          key="preview"
          // Появление: место раскрывается, карточка проявляется. Исчезновение: сначала тает, потом место сворачивается
          initial={{ height: 0, opacity: 0 }}
          animate={{
            height: 'auto',
            opacity: 1,
            transition: { height: { duration: 0.5, ease: EASE }, opacity: { duration: 0.6, delay: 0.1 } },
          }}
          exit={{
            height: 0,
            opacity: 0,
            transition: { opacity: { duration: 0.6, ease: 'easeOut' }, height: { duration: 0.55, delay: 0.35, ease: EASE } },
          }}
          className="overflow-hidden"
        >
          <div className="px-4 pb-3">
            <AnimatePresence mode="popLayout">
              <motion.button
                key={accent}
                type="button"
                onClick={() => onReplay(accent)}
                initial={{ opacity: 0, y: 12, scale: 0.95, filter: 'blur(8px)' }}
                animate={{ opacity: 1, y: 0, scale: 1, filter: 'blur(0px)', transition: { duration: 0.55, ease: EASE } }}
                exit={{ opacity: 0, y: -8, scale: 0.97, filter: 'blur(8px)', transition: { duration: 0.45, ease: 'easeOut' } }}
                className="bg-hero flex w-full items-center gap-3 rounded-2xl p-3.5 text-left text-white shadow-[var(--hero-shadow)]"
              >
                <SampleFlag accent={accent} />
                <span className="min-w-0 flex-1">
                  <span className="flex font-display text-[26px] font-bold leading-none" aria-label={WORD}>
                    {[...`${WORD}!`].map((ch, i) => (
                      <motion.span
                        key={i}
                        aria-hidden
                        initial={{ y: 16, opacity: 0, rotate: -8 }}
                        animate={{ y: 0, opacity: 1, rotate: 0 }}
                        transition={{ delay: 0.08 + i * 0.05, type: 'spring', stiffness: 500, damping: 18 }}
                        className="inline-block"
                      >
                        {ch}
                      </motion.span>
                    ))}
                  </span>
                  <motion.span
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.4 }}
                    className="mt-1 block truncate text-xs text-white/80"
                  >
                    <span className="font-ipa text-sm text-white">{SAMPLE[accent].ipa}</span> · {t(SAMPLE[accent].label)}
                  </motion.span>
                </span>
                <SoundWave playing={playing} />
              </motion.button>
            </AnimatePresence>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function SampleFlag({ accent }: { accent: Accent }) {
  const { Flag } = SAMPLE[accent]
  return (
    <motion.span
      initial={{ rotate: -20, scale: 0.6 }}
      animate={{ rotate: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 400, damping: 14 }}
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white/15"
    >
      <Flag className="block h-[18px] w-[27px] rounded-[3px]" />
    </motion.span>
  )
}

/** Пять столбиков «эквалайзера»: прыгают, пока слово звучит, потом плавно опускаются */
function SoundWave({ playing }: { playing: boolean }) {
  return (
    <span className="flex h-8 shrink-0 items-center gap-[3px]" aria-hidden>
      {[0.5, 0.9, 0.65, 1, 0.55].map((peak, i) => (
        <motion.span
          key={i}
          className="block h-full w-[3px] origin-center rounded-full bg-white/85"
          initial={{ scaleY: 0.25 }}
          animate={{ scaleY: playing ? [0.25, peak, 0.35, peak * 0.8, 0.25] : 0.25 }}
          transition={
            playing
              ? { duration: 0.7, delay: i * 0.06, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.3, ease: 'easeOut' }
          }
        />
      ))}
    </span>
  )
}
