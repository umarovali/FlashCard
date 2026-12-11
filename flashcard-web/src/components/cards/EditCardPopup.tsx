'use client'

import { useEffect } from 'react'
import { Button, Input, Popup, Selector, Toast } from 'antd-mobile'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { useTopics, useUpdateCard } from '@/lib/queries'
import TopicChips from '@/components/topics/TopicChips'
import { errorMessage } from '@/lib/errors'
import { PARTS_OF_SPEECH, type Card } from '@/lib/types'

const schema = z.object({
  word: z.string().trim().min(1).max(100),
  transcription: z.string().trim().max(100),
  partOfSpeech: z.enum(PARTS_OF_SPEECH),
  ru: z.string().trim().min(1),
  kg: z.string().trim(),
  uz: z.string().trim(),
  topicIds: z.array(z.string()),
})
type Values = z.infer<typeof schema>

const toValues = (c: Card): Values => ({
  word: c.word,
  transcription: c.transcription ?? '',
  partOfSpeech: c.partOfSpeech,
  ru: c.translation.ru ?? '',
  kg: c.translation.kg ?? '',
  uz: c.translation.uz ?? '',
  topicIds: c.topicIds ?? [],
})

export default function EditCardPopup({ card, setId, onClose }: { card: Card | null; setId: string; onClose: () => void }) {
  const { t } = useTranslation()
  const update = useUpdateCard(setId)
  const { data: topics = [] } = useTopics()
  const { control, handleSubmit, reset, formState } = useForm<Values>({ resolver: zodResolver(schema) })

  useEffect(() => {
    if (card) reset(toValues(card))
  }, [card, reset])

  const onSubmit = (v: Values) =>
    card &&
    update.mutate(
      {
        id: card.id,
        word: v.word,
        transcription: v.transcription,
        partOfSpeech: v.partOfSpeech,
        translation: { ru: v.ru, kg: v.kg || undefined, uz: v.uz || undefined },
        topicIds: v.topicIds,
      },
      {
        onSuccess: () => {
          Toast.show({ icon: 'success', content: t('common.saved') })
          onClose()
        },
        onError: (e) => Toast.show({ icon: 'fail', content: errorMessage(e, t) }),
      },
    )

  const field = (name: 'word' | 'transcription' | 'ru' | 'kg' | 'uz', label: string) => (
    <div>
      <label className="text-xs text-muted">{label}</label>
      <Controller
        name={name}
        control={control}
        render={({ field: f }) => (
          <div className="mt-1 rounded-xl border border-line bg-surface-2 px-3 py-2">
            <Input value={f.value} onChange={f.onChange} onBlur={f.onBlur} clearable />
          </div>
        )}
      />
      {formState.errors[name] && <p className="mt-1 text-xs text-danger">{t('common.required')}</p>}
    </div>
  )

  return (
    <Popup
      visible={!!card}
      onMaskClick={onClose}
      onClose={onClose}
      bodyClassName="!rounded-t-3xl !bg-surface max-h-[90dvh] overflow-y-auto"
      destroyOnClose
    >
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-3 p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
        <p className="text-center font-display text-lg font-bold text-ink">{t('card.editTitle')}</p>
        {field('word', t('card.word'))}
        {field('transcription', t('card.transcription'))}
        <div>
          <label className="text-xs text-muted">{t('card.partOfSpeech')}</label>
          <Controller
            name="partOfSpeech"
            control={control}
            render={({ field: f }) => (
              <Selector
                className="mt-1"
                columns={3}
                options={PARTS_OF_SPEECH.map((p) => ({ label: t(`pos.${p}`), value: p }))}
                value={f.value ? [f.value] : []}
                onChange={(arr) => arr[0] && f.onChange(arr[0])}
                style={{ '--padding': '8px 6px' } as React.CSSProperties}
              />
            )}
          />
        </div>
        {field('ru', t('card.translation', { lang: 'RU' }))}
        {field('kg', t('card.translation', { lang: 'KG' }))}
        {field('uz', t('card.translation', { lang: 'UZ' }))}
        <div>
          <label className="text-xs text-muted">{t('topic.topics')}</label>
          <Controller
            name="topicIds"
            control={control}
            render={({ field: f }) => (
              <div className="mt-2">
                {/* Скрытые темы не предлагаем, но если слово уже в такой теме — показываем, чтобы можно было убрать */}
                <TopicChips topics={topics.filter((tp) => !tp.hidden || f.value.includes(tp.id))} value={f.value} onChange={f.onChange} />
              </div>
            )}
          />
        </div>
        <Button block color="primary" size="large" type="submit" loading={update.isPending} className="!mt-2 !rounded-xl">
          {t('common.save')}
        </Button>
      </form>
    </Popup>
  )
}
