'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { FiChevronDown } from 'react-icons/fi'
import { PiChatCircleDots, PiQuestion } from 'react-icons/pi'
import { FadeIn, PageHeader } from '@/components/shared/ui'

/** Частые вопросы: аккордеон, ответ плавно раскрывается */
export default function FaqPage() {
  const { t } = useTranslation()
  const items = t('faq.items', { returnObjects: true }) as { q: string; a: string }[]
  const [open, setOpen] = useState<number | null>(0)

  return (
    <>
      <PageHeader title={t('profile.faq')} back="/profile" />
      <div className="flex flex-col gap-3 px-4 pb-4">
        <FadeIn>
          <div className="flex items-center gap-3 px-1 pb-1">
            <span className="bg-hero flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white">
              <PiQuestion size={22} />
            </span>
            <p className="text-sm leading-relaxed text-muted">{t('faq.intro')}</p>
          </div>
        </FadeIn>

        {Array.isArray(items) &&
          items.map((item, i) => {
            const expanded = open === i
            return (
              <FadeIn key={i} index={i + 1}>
                <div className={`glass overflow-hidden rounded-2xl transition-shadow ${expanded ? 'ring-1 ring-brand/20' : ''}`}>
                  <button
                    onClick={() => setOpen(expanded ? null : i)}
                    aria-expanded={expanded}
                    className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
                  >
                    <span
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold transition-colors ${
                        expanded ? 'bg-brand text-white' : 'bg-brand-soft text-brand-text'
                      }`}
                    >
                      {i + 1}
                    </span>
                    <span className="flex-1 text-[15px] font-semibold text-ink">{item.q}</span>
                    <motion.span animate={{ rotate: expanded ? 180 : 0 }} className="text-muted">
                      <FiChevronDown size={18} />
                    </motion.span>
                  </button>
                  <AnimatePresence initial={false}>
                    {expanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                      >
                        <p className="whitespace-pre-line px-4 pb-4 pl-14 text-sm leading-relaxed text-muted">{item.a}</p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </FadeIn>
            )
          })}

        {/* Не нашли ответ — написать нам */}
        <FadeIn index={items.length + 1}>
          <Link href="/profile/feedback?type=question" className="bg-hero mt-2 flex items-center gap-3 rounded-2xl p-4 text-white active:scale-[0.98]">
            <PiChatCircleDots size={28} className="shrink-0" />
            <span className="flex-1">
              <span className="block font-semibold">{t('faq.noAnswer')}</span>
              <span className="block text-xs text-white/75">{t('faq.noAnswerHint')}</span>
            </span>
          </Link>
        </FadeIn>
      </div>
    </>
  )
}
