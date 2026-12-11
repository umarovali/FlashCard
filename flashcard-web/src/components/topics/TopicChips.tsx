'use client'

import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { topicLook, topicName, TOPIC_GRADIENTS } from '@/lib/topics'
import type { Topic } from '@/lib/types'

/**
 * Выбор нескольких тем «таблетками»: выбранная закрашивается градиентом своей темы.
 * counts — число слов рядом с названием (в тесте); темы с нулём не показываются.
 */
export default function TopicChips({
  topics,
  value,
  onChange,
  counts,
}: {
  topics: Topic[]
  value: string[]
  onChange: (ids: string[]) => void
  counts?: Map<string, number>
}) {
  const { t } = useTranslation()
  const list = counts ? topics.filter((topic) => (counts.get(topic.id) ?? 0) > 0) : topics
  const toggle = (id: string) => onChange(value.includes(id) ? value.filter((x) => x !== id) : [...value, id])

  return (
    <div className="flex flex-wrap gap-2">
      {list.map((topic) => {
        const { icon: Icon, color } = topicLook(topic)
        const active = value.includes(topic.id)
        return (
          <motion.button
            key={topic.id}
            type="button"
            whileTap={{ scale: 0.94 }}
            onClick={() => toggle(topic.id)}
            aria-pressed={active}
            className={`flex items-center gap-1.5 rounded-full py-1.5 pl-1.5 pr-3 text-sm font-medium transition-colors ${active ? 'text-white' : 'bg-surface-2 text-ink'}`}
            style={active ? { background: TOPIC_GRADIENTS[color] } : undefined}
          >
            <span
              className="flex h-6 w-6 items-center justify-center rounded-full text-white"
              style={{ background: active ? 'rgba(255,255,255,0.22)' : TOPIC_GRADIENTS[color] }}
            >
              <Icon size={14} />
            </span>
            {topicName(topic, t)}
            {counts && <span className={`tabular-nums ${active ? 'text-white/75' : 'text-muted'}`}>{counts.get(topic.id)}</span>}
          </motion.button>
        )
      })}
    </div>
  )
}
