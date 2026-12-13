'use client'

import { useEffect } from 'react'
import { Button, Popup, Skeleton } from 'antd-mobile'
import { useTranslation } from 'react-i18next'
import { FiVolume2 } from 'react-icons/fi'
import { PiSparkle } from 'react-icons/pi'
import { useWordDetails } from '@/lib/queries'
import { errorMessage } from '@/lib/errors'
import { speak } from '@/lib/speak'
import { track } from '@/lib/track'
import { useSettings } from '@/store/settings'
import { LangTag } from '@/components/cards/WordCard'
import { LANGS, type Card, type WordEntry } from '@/lib/types'

/** Перевод с карточки разбиваем на варианты: «яркий, умный» → совпадёт и «яркий», и «умный» */
const variants = (text: string | undefined) =>
  new Set(
    (text ?? '')
      .toLowerCase()
      .split(/[,;/]/)
      .map((s) => s.trim())
      .filter(Boolean),
  )

/**
 * «Подробнее» о слове: все части речи, значения с переводами, пример к каждому значению, формы слова.
 * Статью пишет ИИ при первом открытии слова кем-либо из учеников — дальше она сразу из базы.
 */
export default function WordDetailsSheet({ card, onClose }: { card: Card | null; onClose: () => void }) {
  const { t } = useTranslation()
  const primary = useSettings((s) => s.translationLang)
  const lang = card?.translation[primary] ? primary : 'ru'
  const query = useWordDetails(card?.id, lang)

  useEffect(() => {
    if (card) track('word_details_open', { word: card.word, lang })
  }, [card, lang])

  const others = card ? LANGS.filter((l) => l !== lang && card.translation[l]) : []

  return (
    <Popup visible={!!card} onMaskClick={onClose} onClose={onClose} bodyClassName="!rounded-t-3xl !bg-surface" destroyOnClose>
      {card && (
        <div className="flex max-h-[85dvh] flex-col overflow-y-auto px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-3">
          <div className="mx-auto mb-4 h-1 w-10 shrink-0 rounded-full bg-line" />

          {/* Слово и произношение */}
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-display text-2xl font-bold leading-tight text-ink">{query.data?.entry.word ?? card.word}</p>
              {(query.data?.entry.transcription ?? card.transcription) && (
                <p className="mt-0.5 font-ipa text-[15px] text-muted">{query.data?.entry.transcription ?? card.transcription}</p>
              )}
            </div>
            <button
              onClick={() => speak(card.word)}
              aria-label={t('card.listen')}
              className="bg-hero flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white active:scale-95"
            >
              <FiVolume2 size={20} />
            </button>
          </div>

          {/* Что записано в карточке ученика — включая другие языки */}
          <div className="mt-4 rounded-2xl bg-surface-2 px-4 py-3">
            <p className="text-[11px] uppercase tracking-widest text-muted">{t('details.fromCard')}</p>
            <div className="mt-1.5 flex flex-col gap-1.5">
              {[lang, ...others].map((l) => (
                <p key={l} className="flex items-center gap-2">
                  <LangTag lang={l} />
                  <span className={l === lang ? 'text-[15px] font-medium text-ink' : 'text-[13px] text-muted'}>{card.translation[l]}</span>
                </p>
              ))}
            </div>
          </div>

          {query.isPending ? (
            <Loading />
          ) : query.isError ? (
            <div className="flex flex-col items-center gap-3 py-8 text-center">
              <p className="text-sm text-muted">{errorMessage(query.error, t)}</p>
              <Button size="small" shape="rounded" onClick={() => void query.refetch()}>
                {t('common.retry')}
              </Button>
            </div>
          ) : (
            <Entry entry={query.data.entry} highlight={variants(card.translation[lang])} />
          )}
        </div>
      )}
    </Popup>
  )
}

function Loading() {
  const { t } = useTranslation()
  return (
    <div className="mt-5">
      <p className="flex items-center gap-2 text-sm font-medium text-ink">
        <PiSparkle className="animate-pulse text-brand-text" size={16} /> {t('details.loading')}
      </p>
      <p className="mt-0.5 text-xs text-muted">{t('details.loadingHint')}</p>
      <div className="mt-4 flex flex-col gap-4">
        {[0, 1, 2].map((i) => (
          <div key={i}>
            <Skeleton.Title animated />
            <Skeleton.Paragraph lineCount={2} animated />
          </div>
        ))}
      </div>
    </div>
  )
}

function Entry({ entry, highlight }: { entry: WordEntry; highlight: Set<string> }) {
  const { t } = useTranslation()
  return (
    <>
      {entry.parts.map((part) => (
        <section key={part.partOfSpeech} className="mt-5">
          <p className="mb-2.5 inline-flex rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand-text">
            {t(`details.pos.${part.partOfSpeech}`, { defaultValue: part.partOfSpeech })}
          </p>
          <ol className="flex flex-col gap-3.5">
            {part.meanings.map((m, i) => (
              <li key={i} className="flex gap-3">
                <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface-2 text-xs font-semibold tabular-nums text-muted">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap gap-1.5">
                    {m.translations.map((tr) => (
                      <span
                        key={tr}
                        className={`rounded-lg px-2 py-0.5 text-[15px] font-medium ${
                          highlight.has(tr.toLowerCase()) ? 'bg-hero text-white' : 'bg-surface-2 text-ink'
                        }`}
                      >
                        {tr}
                      </span>
                    ))}
                  </div>
                  <p className="mt-1 text-[13px] italic text-muted">{m.gloss}</p>
                  <div className="mt-1.5 flex gap-2 rounded-xl border border-line px-3 py-2">
                    <button
                      onClick={() => speak(m.example.en)}
                      aria-label={t('card.listen')}
                      className="-ml-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-brand-text active:bg-brand-soft"
                    >
                      <FiVolume2 size={15} />
                    </button>
                    <div className="min-w-0">
                      <p className="text-sm text-ink">{m.example.en}</p>
                      <p className="text-[13px] text-muted">{m.example.translation}</p>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>
      ))}

      {entry.forms.length > 0 && (
        <section className="mt-6">
          <p className="mb-2 text-xs uppercase tracking-widest text-muted">{t('details.forms')}</p>
          <div className="grid grid-cols-2 gap-2">
            {entry.forms.map((f) => (
              <div key={f.kind} className="rounded-xl bg-surface-2 px-3 py-2">
                <p className="text-[11px] text-muted">{t(`details.form.${f.kind}`, { defaultValue: f.kind })}</p>
                <p className="font-semibold text-ink">{f.form}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <p className="mt-5 flex items-center gap-2 text-xs text-muted">
        <PiSparkle className="shrink-0 text-brand-text" size={14} /> {t('details.aiNote')}
      </p>
    </>
  )
}
