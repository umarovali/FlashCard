'use client'

import { motion } from 'motion/react'
import { useAnimatedNumber } from '@/hooks/useAnimatedNumber'
import { scoreColor } from '@/lib/quiz'

const SIZE = 148
const STROKE = 12
const R = (SIZE - STROKE) / 2
const LENGTH = 2 * Math.PI * R

/** Кольцо с итогом в процентах: дуга и число плавно докручиваются до результата */
export default function ScoreRing({ score }: { score: number }) {
  const value = useAnimatedNumber(score)
  const color = scoreColor(score)

  return (
    <div className="relative" style={{ width: SIZE, height: SIZE }}>
      <svg width={SIZE} height={SIZE} className="-rotate-90">
        <circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill="none" stroke="var(--line)" strokeWidth={STROKE} />
        <motion.circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          fill="none"
          stroke={color}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={LENGTH}
          initial={{ strokeDashoffset: LENGTH }}
          animate={{ strokeDashoffset: LENGTH * (1 - score / 100) }}
          transition={{ duration: 1.2, ease: 'easeOut' }}
          style={{ filter: `drop-shadow(0 4px 10px ${color}55)` }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="font-display text-4xl font-bold tabular-nums" style={{ color }}>
          {value}%
        </span>
      </div>
    </div>
  )
}
