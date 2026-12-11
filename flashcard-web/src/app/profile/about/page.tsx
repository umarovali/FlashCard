'use client'

import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import type { IconType } from 'react-icons'
import {
  PiBooks,
  PiCamera,
  PiCardsThree,
  PiExam,
  PiGraduationCap,
  PiPaintBrush,
  PiShapes,
  PiSparkle,
  PiSpeakerHigh,
  PiTranslate,
  PiWarningCircle,
} from 'react-icons/pi'
import Logo from '@/components/shared/Logo'
import { FadeIn, PageHeader } from '@/components/shared/ui'

const STEPS: IconType[] = [PiCamera, PiSparkle, PiGraduationCap]
const FEATURES: { icon: IconType; key: string; tint: string }[] = [
  { icon: PiCardsThree, key: 'cards', tint: 'from-[#f48fb1] to-[#c2185b]' },
  { icon: PiTranslate, key: 'langs', tint: 'from-[#64b5f6] to-[#1e63c4]' },
  { icon: PiExam, key: 'quiz', tint: 'from-[#ffb74d] to-[#e8710a]' },
  { icon: PiShapes, key: 'topics', tint: 'from-[#81c784] to-[#2e7d32]' },
  { icon: PiSpeakerHigh, key: 'voice', tint: 'from-[#9575cd] to-[#5e35b1]' },
  { icon: PiPaintBrush, key: 'skins', tint: 'from-[#4dd0e1] to-[#00838f]' },
]

export default function AboutPage() {
  const { t } = useTranslation()

  return (
    <>
      <PageHeader title={t('profile.about')} back="/profile" />
      <div className="flex flex-col gap-5 px-4 pb-4">
        {/* Шапка с логотипом */}
        <FadeIn>
          <div className="bg-hero relative overflow-hidden rounded-3xl px-5 pb-6 pt-7 text-center text-white">
            <div className="absolute -left-12 -top-12 h-40 w-40 rounded-full bg-white/10" />
            <div className="absolute -bottom-10 -right-6 h-32 w-32 rounded-full bg-white/10" />
            <motion.div
              initial={{ scale: 0.6, rotate: -8, opacity: 0 }}
              animate={{ scale: 1, rotate: 0, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 220, damping: 16, delay: 0.1 }}
              className="relative mx-auto flex h-20 w-20 items-center justify-center rounded-[26px] bg-white shadow-xl"
            >
              <Logo size={52} />
            </motion.div>
            <h2 className="relative mt-4 font-display text-2xl font-bold">FlashCard</h2>
            <p className="relative mx-auto mt-2 max-w-[300px] text-sm leading-relaxed text-white/80">{t('about.tagline')}</p>
          </div>
        </FadeIn>

        {/* Как это работает: три шага */}
        <FadeIn index={1}>
          <section className="glass rounded-3xl p-5">
            <h3 className="font-display text-base font-bold text-ink">{t('about.howTitle')}</h3>
            <ol className="mt-4 flex flex-col">
              {STEPS.map((Icon, i) => (
                <li key={i} className="relative flex gap-4 pb-5 last:pb-0">
                  {/* Линия между шагами */}
                  {i < STEPS.length - 1 && <span className="absolute left-[21px] top-12 h-[calc(100%-3rem)] w-0.5 rounded bg-brand-soft" />}
                  <span className="bg-hero relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white">
                    <Icon size={22} />
                    <span className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-surface text-[11px] font-bold text-brand-text shadow">
                      {i + 1}
                    </span>
                  </span>
                  <div className="pt-0.5">
                    <p className="font-semibold text-ink">{t(`about.step${i + 1}Title`)}</p>
                    <p className="mt-1 text-sm leading-relaxed text-muted">{t(`about.step${i + 1}Text`)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </FadeIn>

        {/* Что умеет */}
        <FadeIn index={2}>
          <section>
            <h3 className="px-1 font-display text-base font-bold text-ink">{t('about.featuresTitle')}</h3>
            <div className="mt-3 grid grid-cols-2 gap-3">
              {FEATURES.map(({ icon: Icon, key, tint }, i) => (
                <motion.div
                  key={key}
                  initial={{ opacity: 0, y: 12 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: (i % 2) * 0.06 }}
                  className="glass rounded-2xl p-4"
                >
                  <span className={`flex h-10 w-10 items-center justify-center rounded-xl bg-linear-to-br text-white shadow-md ${tint}`}>
                    <Icon size={20} />
                  </span>
                  <p className="mt-3 text-sm font-semibold text-ink">{t(`about.f.${key}Title`)}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">{t(`about.f.${key}Text`)}</p>
                </motion.div>
              ))}
            </div>
          </section>
        </FadeIn>

        {/* Важно: переводы делает ИИ */}
        <FadeIn index={3}>
          <section className="rounded-3xl border border-[#f2c66d]/50 bg-[#fff6e0] p-5 dark:border-[#f2c66d]/20 dark:bg-[#2e2612]">
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f5b53d] text-white">
                <PiWarningCircle size={20} />
              </span>
              <h3 className="font-display text-base font-bold text-[#6b4a06] dark:text-[#f5d58f]">{t('about.aiTitle')}</h3>
            </div>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-[#7a5a14] dark:text-[#e8cf98]">{t('about.aiText')}</p>
          </section>
        </FadeIn>

        <p className="flex items-center justify-center gap-1.5 pt-1 text-xs text-muted">
          <PiBooks size={14} /> {t('about.madeIn')}
        </p>
      </div>
    </>
  )
}
