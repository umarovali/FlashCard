'use client'

import { motion } from 'motion/react'
import { Button, Toast } from 'antd-mobile'
import { useTranslation } from 'react-i18next'
import { FiCheck, FiCpu, FiVolume2 } from 'react-icons/fi'
import { useAcceptQuizItem } from '@/lib/queries'
import { quizRunHref, scoreTitle, VERDICT_STYLE } from '@/lib/quiz'
import { errorMessage } from '@/lib/errors'
import { speak } from '@/lib/speak'
import { useNavigate } from '@/store/nav'
import { FadeIn, Section } from '@/components/shared/ui'
import ScoreRing from './ScoreRing'
import type { QuizResult, QuizResultItem, Verdict } from '@/lib/types'

/** Итог теста или диктанта: процент, счёт по вердиктам, разбор каждого слова */
export default function QuizResultView({ result }: { result: QuizResult }) {
  const { t } = useTranslation()
  const { replace, up } = useNavigate()
  const isDictation = result.mode === 'dictation'

  const count = (v: Verdict) => result.items.filter((i) => i.verdict === v).length
  const mistakes = [...new Set(result.items.filter((i) => i.verdict !== 'correct').map((i) => i.cardId))]
  const all = [...new Set(result.items.map((i) => i.cardId))]
  // Новая попытка заменяет этот экран — «назад» из неё ведёт к тестам, а не к старому итогу
  const run = (cardIds: string[]) => replace(quizRunHref({ mode: result.mode, direction: result.direction ?? 'forward', cardIds }))

  const stats: { verdict: Verdict; label: string; show: boolean }[] = [
    { verdict: 'correct', label: isDictation ? t('quiz.correct') : t('quiz.knew'), show: true },
    { verdict: 'typo', label: t('quiz.typo'), show: isDictation },
    { verdict: 'wrong', label: isDictation ? t('quiz.wrong') : t('quiz.didntKnow'), show: true },
  ]

  return (
    <div className="flex flex-col gap-4 px-4 pb-8">
      <div className="flex flex-col items-center pt-4 text-center">
        <motion.div initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 220, damping: 18 }}>
          <ScoreRing score={result.score} />
        </motion.div>
        <h1 className="mt-4 font-display text-2xl font-bold text-ink">{t(scoreTitle(result.score))}</h1>
        <p className="mt-1 text-sm text-muted">
          {isDictation ? t('quiz.modeDictation') : t('quiz.modeTest')} · {t('quiz.words', { count: result.total })}
        </p>
      </div>

      <div className={`grid gap-3 ${isDictation ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {stats
          .filter((s) => s.show)
          .map((s, i) => (
            <FadeIn key={s.verdict} index={i}>
              <div className={`rounded-2xl p-3 text-center ${VERDICT_STYLE[s.verdict].bg}`}>
                <p className={`font-display text-2xl font-bold ${VERDICT_STYLE[s.verdict].fg}`}>{count(s.verdict)}</p>
                <p className={`text-[11px] leading-tight ${VERDICT_STYLE[s.verdict].fg}`}>{s.label}</p>
              </div>
            </FadeIn>
          ))}
      </div>
      {isDictation && count('typo') > 0 && <p className="-mt-2 text-center text-xs text-muted">{t('quiz.typoHint')}</p>}

      <div className="flex flex-col gap-3">
        {mistakes.length > 0 && (
          <Button block color="primary" size="large" className="!rounded-xl" onClick={() => run(mistakes)}>
            {t('quiz.repeatMistakes')} · {mistakes.length}
          </Button>
        )}
        <Button block size="large" className="!rounded-xl" onClick={() => run(all)}>
          {t('quiz.again')}
        </Button>
        <button onClick={() => up('/learn/quiz')} className="py-1 text-center text-sm font-medium text-brand-text">
          {t('quiz.toQuiz')}
        </button>
      </div>

      <Section title={t('quiz.answers')}>
        <ul className="divide-y divide-line">
          {result.items.map((item, index) => (
            <ResultRow key={index} item={item} index={index} resultId={result.id} isDictation={isDictation} />
          ))}
        </ul>
      </Section>
    </div>
  )
}

function ResultRow({ item, index, resultId, isDictation }: { item: QuizResultItem; index: number; resultId: string; isDictation: boolean }) {
  const { t } = useTranslation()
  const accept = useAcceptQuizItem()
  const style = VERDICT_STYLE[item.verdict]
  // Карточку всегда показываем как «слово — перевод», в какую бы сторону ни спрашивали
  const translation = item.reversed ? item.prompt : item.expected

  const onAccept = () =>
    accept.mutate(
      { id: resultId, index },
      { onError: (e) => Toast.show({ icon: 'fail', content: errorMessage(e, t) }) },
    )

  return (
    <li className="flex gap-3 px-4 py-3">
      <span className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${style.bg} ring-2 ring-current ${style.fg}`} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <p className="truncate font-display font-bold text-ink">{item.word}</p>
          <button
            onClick={() => speak(item.word)}
            aria-label={t('card.listen')}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted active:bg-surface-2"
          >
            <FiVolume2 size={14} />
          </button>
        </div>
        <p className="text-sm text-muted">{translation}</p>

        {isDictation && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
            <span className={`rounded-lg px-2 py-1 font-medium ${style.bg} ${style.fg}`}>
              {t('quiz.yourAnswer')}: {item.answer?.trim() || t('quiz.noAnswer')}
            </span>
            {item.byAi && !item.accepted && (
              <span className="inline-flex items-center gap-1 text-muted">
                <FiCpu size={12} /> {t('quiz.byAi')}
              </span>
            )}
            {item.accepted && (
              <span className="inline-flex items-center gap-1 text-[var(--other-fg)]">
                <FiCheck size={12} /> {t('quiz.accepted')}
              </span>
            )}
          </div>
        )}
      </div>
      {isDictation && item.verdict !== 'correct' && (
        <Button size="mini" fill="outline" shape="rounded" loading={accept.isPending} onClick={onAccept} className="shrink-0 self-center">
          {t('quiz.accept')}
        </Button>
      )}
    </li>
  )
}
