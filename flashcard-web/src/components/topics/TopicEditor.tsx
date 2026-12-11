'use client'

import { Button, Input, Popup, Toast } from 'antd-mobile'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'motion/react'
import { useTranslation } from 'react-i18next'
import { FiCheck } from 'react-icons/fi'
import { useCreateTopic, useUpdateTopic } from '@/lib/queries'
import { errorMessage } from '@/lib/errors'
import { TOPIC_GRADIENTS, TOPIC_ICONS, TopicIcon } from '@/lib/topics'
import { TOPIC_COLORS, type Topic } from '@/lib/types'

const schema = z.object({
  name: z.string().trim().min(1).max(40),
  icon: z.string(),
  color: z.enum(TOPIC_COLORS),
})
type Values = z.infer<typeof schema>

/**
 * Своя тема: название, иконка из набора Phosphor и цвет. topic — изменить, без него — создать.
 * onCreated получает новую тему (например, чтобы сразу открыть её).
 */
export default function TopicEditor({
  visible,
  topic,
  onClose,
  onCreated,
}: {
  visible: boolean
  topic?: Topic | null
  onClose: () => void
  onCreated?: (topic: Topic) => void
}) {
  return (
    // destroyOnClose: форма каждый раз начинается с актуальных значений
    <Popup visible={visible} onMaskClick={onClose} onClose={onClose} destroyOnClose bodyClassName="!rounded-t-3xl !bg-surface max-h-[90dvh] overflow-y-auto">
      <EditorForm topic={topic} onClose={onClose} onCreated={onCreated} />
    </Popup>
  )
}

function EditorForm({ topic, onClose, onCreated }: { topic?: Topic | null; onClose: () => void; onCreated?: (topic: Topic) => void }) {
  const { t } = useTranslation()
  const create = useCreateTopic()
  const update = useUpdateTopic()
  const { control, handleSubmit, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { name: topic?.name ?? '', icon: topic?.icon ?? 'Star', color: topic?.color ?? 'violet' },
  })
  // Живое превью: иконка и цвет меняются сразу при выборе
  const preview = useWatch({ control }) as Values
  const fail = (e: unknown) => Toast.show({ icon: 'fail', content: errorMessage(e, t) })

  const onSubmit = (v: Values) =>
    topic
      ? update.mutate({ id: topic.id, ...v }, { onSuccess: onClose, onError: fail })
      : create.mutate(v, {
          onSuccess: (created) => {
            onClose()
            onCreated?.(created)
          },
          onError: fail,
        })

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
      <p className="text-center font-display text-lg font-bold text-ink">{topic ? t('topic.editTitle') : t('topic.newTitle')}</p>

      {/* Название рядом с живым превью иконки */}
      <div className="flex items-center gap-3">
        <motion.div key={`${preview.icon}-${preview.color}`} initial={{ scale: 0.8 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 20 }}>
          <TopicIcon topic={{ key: null, icon: preview.icon, color: preview.color }} size={52} />
        </motion.div>
        <div className="min-w-0 flex-1">
          <label className="text-xs text-muted">{t('topic.name')}</label>
          <Controller
            name="name"
            control={control}
            render={({ field }) => (
              <div className="mt-1 rounded-xl border border-line bg-surface-2 px-3 py-2">
                <Input value={field.value} onChange={field.onChange} onBlur={field.onBlur} placeholder={t('topic.namePlaceholder')} maxLength={40} clearable autoFocus={!topic} />
              </div>
            )}
          />
          {formState.errors.name && <p className="mt-1 text-xs text-danger">{t('common.required')}</p>}
        </div>
      </div>

      <div>
        <label className="text-xs text-muted">{t('topic.color')}</label>
        <Controller
          name="color"
          control={control}
          render={({ field }) => (
            <div className="mt-2 flex justify-between">
              {TOPIC_COLORS.map((c) => (
                <motion.button
                  key={c}
                  type="button"
                  whileTap={{ scale: 0.85 }}
                  onClick={() => field.onChange(c)}
                  aria-label={c}
                  aria-pressed={field.value === c}
                  className={`flex h-9 w-9 items-center justify-center rounded-full text-white transition-shadow ${field.value === c ? 'ring-2 ring-ink/70 ring-offset-2 ring-offset-[var(--surface)]' : ''}`}
                  style={{ background: TOPIC_GRADIENTS[c] }}
                >
                  {field.value === c && <FiCheck size={16} />}
                </motion.button>
              ))}
            </div>
          )}
        />
      </div>

      <div>
        <label className="text-xs text-muted">{t('topic.icon')}</label>
        <Controller
          name="icon"
          control={control}
          render={({ field }) => (
            <div className="mt-2 grid max-h-[240px] grid-cols-7 gap-1.5 overflow-y-auto rounded-2xl bg-surface-2 p-2">
              {Object.entries(TOPIC_ICONS).map(([name, Icon]) => {
                const active = field.value === name
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => field.onChange(name)}
                    aria-label={name}
                    aria-pressed={active}
                    className={`flex aspect-square items-center justify-center rounded-xl transition-colors ${active ? 'text-white' : 'text-ink active:bg-surface'}`}
                    style={active ? { background: TOPIC_GRADIENTS[preview.color] } : undefined}
                  >
                    <Icon size={22} />
                  </button>
                )
              })}
            </div>
          )}
        />
      </div>

      <Button block color="primary" size="large" type="submit" loading={create.isPending || update.isPending} className="!rounded-xl">
        {topic ? t('common.save') : t('topic.create')}
      </Button>
    </form>
  )
}
