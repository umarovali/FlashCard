'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { motion } from 'motion/react'
import { Checkbox, List, Picker, Switch } from 'antd-mobile'
import { RightOutline } from 'antd-mobile-icons'
import { useTranslation } from 'react-i18next'
import { FiCheckSquare, FiEdit3 } from 'react-icons/fi'
import { useQuizPool, useQuizResults, useQuizUnits, useSets, useTopics } from '@/lib/queries'
import TopicChips from '@/components/topics/TopicChips'
import { quizRunHref, scoreColor } from '@/lib/quiz'
import { formatDate } from '@/lib/format'
import { useLanguage } from '@/hooks/useLanguage'
import { useQuizSettings, type QuizSource } from '@/store/quiz'
import { EmptyState, FadeIn, ListSkeleton, PageHeader, Section, Segmented } from '@/components/shared/ui'
import type { QuizMode, QuizResultSummary } from '@/lib/types'

const PRESETS = [5, 10, 20, 30, 50]
/** Меньше пяти слов — это не тест */
const MIN_WORDS = 5

export default function QuizSetupPage() {
  const { t } = useTranslation()
  const router = useRouter()
  const s = useQuizSettings()
  const { data: sets, isPending } = useSets()
  const unitsQuery = useQuizUnits()
  const units = useMemo(() => unitsQuery.data ?? [], [unitsQuery.data])

  // Номера юнитов для выбора «с — по»: начала и концы всех диапазонов
  const unitOptions = useMemo(() => [...new Set(units.flatMap((u) => [u.from, u.to]))].sort((a, b) => a - b), [units])
  const unitFrom = s.unitFrom !== null && unitOptions.includes(s.unitFrom) ? s.unitFrom : unitOptions[0]
  const unitTo = s.unitTo !== null && unitOptions.includes(s.unitTo) ? s.unitTo : unitOptions.at(-1)
  // Удалённые наборы могли остаться в сохранённом выборе; в первый раз выбраны все
  const setIds = s.setIds === null ? (sets ?? []).map((set) => set.id) : s.setIds.filter((id) => sets?.some((set) => set.id === id))
  const source: QuizSource = s.source === 'units' && unitOptions.length ? 'units' : 'sets'

  const sourceParams = source === 'sets' ? { setIds } : { unitFrom, unitTo }
  const sourceEmpty = source === 'sets' ? !setIds.length : unitFrom === undefined

  // Сколько слов — считает сервер: темы и юниты пересекаются по-разному.
  // Первый запрос — по выбранным наборам/юнитам (и число слов в каждой теме), второй — с учётом тем
  const { data: topics = [] } = useTopics()
  const sourcePool = useQuizPool(sourceParams, !!sets && !sourceEmpty)
  const topicCounts = useMemo(() => new Map(sourcePool.data?.topics.map((x) => [x.id, x.count])), [sourcePool.data])
  // Тема, которой нет в выбранных наборах/юнитах, не участвует — иначе тест был бы пустым
  const topicIds = s.topicIds.filter((id) => (topicCounts.get(id) ?? 0) > 0)
  const topicPool = useQuizPool({ ...sourceParams, topicIds }, !!sets && !sourceEmpty && topicIds.length > 0)
  const pool = sourceEmpty ? 0 : ((topicIds.length ? topicPool.data?.total : sourcePool.data?.total) ?? 0)
  // 0 — все слова. Если выбрано не меньше, чем есть (например, наборы поменялись), — тоже все
  const count = !s.count || s.count >= pool ? 0 : Math.max(MIN_WORDS, s.count)
  const size = count || pool
  const canStart = pool >= MIN_WORDS

  const toggleSet = (id: string) =>
    s.update({ setIds: setIds.includes(id) ? setIds.filter((x) => x !== id) : [...setIds, id] })

  const pickUnit = async (field: 'unitFrom' | 'unitTo') => {
    const value = await Picker.prompt({
      columns: [unitOptions.map((u) => ({ label: t('card.unit', { unit: u }), value: String(u) }))],
      defaultValue: [String(field === 'unitFrom' ? unitFrom : unitTo)],
      confirmText: t('common.save'),
      cancelText: t('common.cancel'),
    })
    if (!value?.[0]) return
    const n = Number(value[0])
    // «С» не может быть больше «По» — подтягиваем вторую границу
    if (field === 'unitFrom') s.update({ unitFrom: n, unitTo: Math.max(n, unitTo ?? n) })
    else s.update({ unitTo: n, unitFrom: Math.min(n, unitFrom ?? n) })
  }

  const start = () =>
    router.push(
      quizRunHref({
        mode: s.mode,
        bothWays: s.bothWays,
        count: count || undefined,
        topicIds,
        ...sourceParams,
      }),
    )

  const hint = !pool
    ? source === 'sets'
      ? t('quiz.nothingSelected')
      : t('quiz.noWordsInUnits')
    : !canStart
      ? t('quiz.minWords', { count: MIN_WORDS })
      : null

  return (
    <>
      <PageHeader title={t('quiz.title')} subtitle={t('quiz.subtitle')} back="/learn" />
      <div className="flex flex-col gap-4 px-4">
        {/* Режим */}
        <div className="grid grid-cols-2 gap-3">
          <ModeCard mode="test" active={s.mode === 'test'} icon={<FiCheckSquare size={20} />} title={t('quiz.modeTest')} hint={t('quiz.testHint')} />
          <ModeCard mode="dictation" active={s.mode === 'dictation'} icon={<FiEdit3 size={20} />} title={t('quiz.modeDictation')} hint={t('quiz.dictationHint')} />
        </div>
        <p className="-mt-1 px-1 text-xs text-muted">{s.mode === 'test' ? t('quiz.modeTestHint') : t('quiz.modeDictationHint')}</p>

        {/* Какие слова */}
        <Section title={t('quiz.source')}>
          <div className="px-4 pb-3 pt-2">
            <Segmented
              layoutId="quiz-source"
              value={source}
              onChange={(v) => s.update({ source: v })}
              options={[
                { value: 'sets', label: t('quiz.bySets') },
                { value: 'units', label: t('quiz.byUnits'), disabled: !unitOptions.length },
              ]}
            />
            {unitsQuery.isSuccess && !unitOptions.length && <p className="mt-2 text-xs text-muted">{t('quiz.noUnits')}</p>}
          </div>

          {source === 'sets' ? (
            isPending ? (
              <div className="px-4 pb-4">
                <ListSkeleton rows={2} />
              </div>
            ) : !sets?.length ? (
              <EmptyState title={t('learn.noSets')} />
            ) : (
              <List className="section-list">
                {sets.length > 1 && (
                  <List.Item
                    onClick={() => s.update({ setIds: setIds.length === sets.length ? [] : sets.map((x) => x.id) })}
                    extra={<span className="text-sm text-brand-text">{setIds.length === sets.length ? t('quiz.clearAll') : t('quiz.selectAll')}</span>}
                  >
                    <span className="text-sm text-muted">{t('sets.title')}</span>
                  </List.Item>
                )}
                {sets.map((set) => (
                  <List.Item
                    key={set.id}
                    onClick={() => toggleSet(set.id)}
                    prefix={<Checkbox checked={setIds.includes(set.id)} onClick={(e) => e.stopPropagation()} onChange={() => toggleSet(set.id)} />}
                    extra={<span className="text-sm tabular-nums text-muted">{set.cardsCount}</span>}
                    arrowIcon={false}
                  >
                    <span className="line-clamp-1">{set.title}</span>
                  </List.Item>
                ))}
              </List>
            )
          ) : (
            <List className="section-list">
              <List.Item onClick={() => pickUnit('unitFrom')} extra={t('card.unit', { unit: unitFrom })}>
                {t('quiz.unitFrom')}
              </List.Item>
              <List.Item onClick={() => pickUnit('unitTo')} extra={t('card.unit', { unit: unitTo })}>
                {t('quiz.unitTo')}
              </List.Item>
            </List>
          )}
        </Section>

        {/* Темы — фильтр поверх наборов или юнитов */}
        {topicCounts.size > 0 && (
          <Section title={t('topic.topics')}>
            <div className="px-4 pb-4 pt-2">
              <TopicChips
                topics={topics.filter((topic) => !topic.hidden || topicIds.includes(topic.id))}
                value={topicIds}
                onChange={(ids) => s.update({ topicIds: ids })}
                counts={topicCounts}
              />
              <div className="mt-3 flex items-center justify-between text-xs">
                <span className="text-muted">{topicIds.length ? t('quiz.words', { count: pool }) : t('topic.quizTopicsHint')}</span>
                {topicIds.length > 0 && (
                  <button onClick={() => s.update({ topicIds: [] })} className="font-medium text-brand-text">
                    {t('quiz.clearAll')}
                  </button>
                )}
              </div>
            </div>
          </Section>
        )}

        {/* Сколько слов и направление */}
        <Section title={t('quiz.count')}>
          <CountPicker pool={pool} count={count} onChange={(n) => s.update({ count: n })} />
          <List className="section-list">
            <List.Item
              description={s.mode === 'dictation' ? t('quiz.bothWaysHintDictation') : t('learn.bothWaysHint')}
              extra={<Switch checked={s.bothWays} onChange={(bothWays) => s.update({ bothWays })} />}
            >
              {t('learn.bothWays')}
            </List.Item>
          </List>
        </Section>

        <motion.button
          whileTap={canStart ? { scale: 0.97 } : undefined}
          disabled={!canStart}
          onClick={start}
          className="bg-hero flex flex-col items-center rounded-2xl py-3.5 text-white transition-opacity disabled:opacity-50"
        >
          <span className="font-display text-lg font-bold">{t('quiz.start')}</span>
          <span className="text-xs text-white/75">{hint ?? `${s.mode === 'test' ? t('quiz.modeTest') : t('quiz.modeDictation')} · ${t('quiz.words', { count: size })}`}</span>
        </motion.button>

        <History />
      </div>
    </>
  )
}

function ModeCard({ mode, active, icon, title, hint }: { mode: QuizMode; active: boolean; icon: React.ReactNode; title: string; hint: string }) {
  const update = useQuizSettings((s) => s.update)
  return (
    <motion.button
      whileTap={{ scale: 0.97 }}
      onClick={() => update({ mode })}
      className={`relative overflow-hidden rounded-2xl p-4 text-left transition-colors ${active ? 'text-white' : 'glass text-ink'}`}
    >
      {active && <motion.span layoutId="quiz-mode" className="bg-hero absolute inset-0 -z-0" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
      <span className="relative flex flex-col gap-2">
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${active ? 'bg-white/15' : 'bg-brand-soft text-brand-text'}`}>{icon}</span>
        <span className="font-display font-bold">{title}</span>
        <span className={`text-xs ${active ? 'text-white/75' : 'text-muted'}`}>{hint}</span>
      </span>
    </motion.button>
  )
}

/**
 * Сколько слов. Сверху — готовые числа (только меньше доступного: больше взять нельзя),
 * снизу — своё число от 5 и кнопка «Все».
 */
function CountPicker({ pool, count, onChange }: { pool: number; count: number; onChange: (count: number) => void }) {
  const { t } = useTranslation()
  const presets = PRESETS.filter((n) => n < pool)
  const custom = count !== 0 && !presets.includes(count)
  const [draft, setDraft] = useState<string | null>(null)
  const editing = draft !== null

  /** Своё число: меньше 5 — поднимаем до 5, не меньше доступного — это «Все» */
  const commit = (text: string) => {
    setDraft(null)
    const n = parseInt(text, 10)
    if (Number.isNaN(n)) return
    onChange(n >= pool ? 0 : Math.max(MIN_WORDS, n))
  }

  return (
    <div className="flex flex-col gap-2 px-4 pb-4 pt-2">
      {presets.length > 0 && (
        <div className="flex gap-2">
          {presets.map((n) => (
            <Chip key={n} active={count === n} onClick={() => onChange(n)}>
              {n}
            </Chip>
          ))}
        </div>
      )}
      <div className="flex gap-2">
        <label
          className={`flex min-w-0 flex-1 items-center gap-2 rounded-xl px-3 transition-colors focus-within:ring-2 focus-within:ring-brand/50 ${
            custom && !editing ? 'bg-hero text-white' : 'bg-surface-2 text-ink'
          } ${pool <= MIN_WORDS ? 'opacity-40' : ''}`}
        >
          <FiEdit3 size={15} className={custom && !editing ? 'text-white/80' : 'text-muted'} />
          <input
            type="number"
            inputMode="numeric"
            min={MIN_WORDS}
            max={pool}
            disabled={pool <= MIN_WORDS}
            value={draft ?? (custom ? String(count) : '')}
            placeholder={t('quiz.customPlaceholder', { min: MIN_WORDS, max: pool })}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={(e) => commit(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
            aria-label={t('quiz.customPlaceholder', { min: MIN_WORDS, max: pool })}
            className="min-w-0 flex-1 bg-transparent py-2.5 text-sm font-semibold tabular-nums outline-none placeholder:font-normal placeholder:text-muted [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
          />
        </label>
        <Chip active={count === 0} onClick={() => onChange(0)} wide>
          {t('quiz.all')} · {pool}
        </Chip>
      </div>
    </div>
  )
}

function Chip({ active, onClick, wide, children }: { active: boolean; onClick: () => void; wide?: boolean; children: React.ReactNode }) {
  return (
    <motion.button
      whileTap={{ scale: 0.92 }}
      onClick={onClick}
      className={`rounded-xl py-2.5 text-sm font-semibold tabular-nums transition-colors ${wide ? 'shrink-0 px-4' : 'flex-1'} ${
        active ? 'bg-hero text-white' : 'bg-surface-2 text-ink'
      }`}
    >
      {children}
    </motion.button>
  )
}

function History() {
  const { t } = useTranslation()
  const { data } = useQuizResults(10)
  if (!data?.length) return null
  return (
    <Section title={t('quiz.history')} className="mb-2">
      <div className="divide-y divide-line">
        {data.map((r, i) => (
          <FadeIn key={r.id} index={i}>
            <HistoryItem result={r} />
          </FadeIn>
        ))}
      </div>
    </Section>
  )
}

function HistoryItem({ result }: { result: QuizResultSummary }) {
  const { t } = useTranslation()
  const { lang } = useLanguage()
  const color = scoreColor(result.score)
  return (
    <Link href={`/learn/quiz/results/${result.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-surface-2">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-text">
          {result.mode === 'dictation' ? <FiEdit3 size={18} /> : <FiCheckSquare size={18} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-ink">{result.mode === 'dictation' ? t('quiz.modeDictation') : t('quiz.modeTest')}</span>
          <span className="block text-xs text-muted">
            {formatDate(result.createdAt, lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} · {t('quiz.words', { count: result.total })}
          </span>
        </span>
        <span className="rounded-full px-2.5 py-1 font-display text-sm font-bold tabular-nums" style={{ color, backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)` }}>
          {result.score}%
        </span>
        <RightOutline className="shrink-0 text-muted" />
    </Link>
  )
}
