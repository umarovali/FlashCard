'use client'

import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import axios from 'axios'
import dayjs, { type Dayjs } from 'dayjs'
import { App, AutoComplete, Button, Card, DatePicker, Drawer, Input, InputNumber, Space, Switch, Tag, Tooltip } from 'antd'
import {
  ArrowDownOutlined,
  ArrowUpOutlined,
  DeleteOutlined,
  FileImageOutlined,
  FontSizeOutlined,
  LeftOutlined,
  RightOutlined,
  VideoCameraOutlined,
} from '@ant-design/icons'
import { api } from '@/lib/api'
import type { AdminStory, StoryInput, StorySlide } from '@/lib/types'
import MediaField from './MediaField'
import StoryPreview from './StoryPreview'

const MAX_SLIDES = 10

/** Фоны текстовых слайдов — тёмные, чтобы белый текст читался */
const TEXT_COLORS = ['#5b4fe0', '#7c3aed', '#db2777', '#ea580c', '#059669', '#0284c7', '#1f1a3d']

/** Куда может вести кнопка внутри приложения */
const APP_LINKS = [
  { value: '/scan', label: '/scan — Сканер' },
  { value: '/learn', label: '/learn — Учить' },
  { value: '/learn/quiz', label: '/learn/quiz — Тест и диктант' },
  { value: '/cards', label: '/cards — Карточки' },
  { value: '/profile', label: '/profile — Профиль' },
]

const TYPE_LABEL: Record<StorySlide['type'], string> = { image: 'Картинка', video: 'Видео', text: 'Текст' }

type DraftSlide = StorySlide & { key: string }
type Draft = Omit<StoryInput, 'slides'> & { slides: DraftSlide[] }

let keySeq = 0
const withKey = (s: StorySlide): DraftSlide => ({ ...s, key: `s${++keySeq}` })

const emptyDraft = (): Draft => ({
  title: '',
  cover: '',
  slides: [withKey({ type: 'image', url: '' })],
  buttonText: null,
  buttonUrl: null,
  startsAt: null,
  endsAt: null,
  published: false,
})

const fromStory = (s: AdminStory): Draft => ({
  title: s.title,
  cover: s.cover,
  slides: s.slides.map(withKey),
  buttonText: s.buttonText,
  buttonUrl: s.buttonUrl,
  startsAt: s.startsAt,
  endsAt: s.endsAt,
  published: s.published,
})

/** Проверка перед сохранением: первая проблема — понятным текстом */
function problem(d: Draft): string | null {
  if (!d.title.trim()) return 'Напишите название'
  if (!d.cover) return 'Добавьте обложку'
  if (!d.slides.length) return 'Добавьте хотя бы один слайд'
  const n = d.slides.findIndex((s) => (s.type === 'text' ? !s.text.trim() : !s.url))
  if (n >= 0) return `Слайд ${n + 1}: ${d.slides[n].type === 'text' ? 'нет текста' : 'нет файла'}`
  if (!d.buttonText?.trim() !== !d.buttonUrl?.trim()) return 'У кнопки нужны и текст, и ссылка (или очистите оба поля)'
  if (d.buttonUrl && !/^(https?:\/\/\S+|\/\S*)$/.test(d.buttonUrl.trim())) return 'Ссылка кнопки: https://… или путь вроде /scan'
  if (d.startsAt && d.endsAt && !dayjs(d.endsAt).isAfter(d.startsAt)) return 'Дата окончания должна быть позже начала'
  return null
}

const toInput = (d: Draft): StoryInput => ({
  ...d,
  title: d.title.trim(),
  buttonText: d.buttonText?.trim() || null,
  buttonUrl: d.buttonUrl?.trim() || null,
  // key — только для списка в редакторе, на сервер не отправляем
  slides: d.slides.map((s) => {
    const { key, ...slide } = s
    void key
    return slide
  }),
})

/** Создание и правка истории: слева поля, справа — как увидит ученик */
export default function StoryEditor({ story, open, onClose }: { story: AdminStory | null; open: boolean; onClose: () => void }) {
  const { message } = App.useApp()
  const client = useQueryClient()
  const [draft, setDraft] = useState<Draft>(() => (story ? fromStory(story) : emptyDraft()))
  const [current, setCurrent] = useState(0)
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }))
  const setSlide = (i: number, patch: Partial<StorySlide>) =>
    setDraft((d) => ({ ...d, slides: d.slides.map((s, j) => (j === i ? ({ ...s, ...patch } as DraftSlide) : s)) }))

  const addSlide = (type: StorySlide['type']) => {
    const slide: StorySlide = type === 'text' ? { type, text: '', bg: TEXT_COLORS[0] } : { type, url: '' }
    setDraft((d) => ({ ...d, slides: [...d.slides, withKey(slide)] }))
    setCurrent(draft.slides.length)
  }
  const moveSlide = (i: number, dir: -1 | 1) => {
    const j = i + dir
    setDraft((d) => {
      const slides = [...d.slides]
      ;[slides[i], slides[j]] = [slides[j], slides[i]]
      return { ...d, slides }
    })
    setCurrent(j)
  }
  const removeSlide = (i: number) => {
    setDraft((d) => ({ ...d, slides: d.slides.filter((_, j) => j !== i) }))
    setCurrent((c) => Math.max(0, Math.min(c, draft.slides.length - 2)))
  }

  const save = useMutation({
    mutationFn: (input: StoryInput) => (story ? api.updateStory(story.id, input) : api.createStory(input)),
    onSuccess: () => {
      void message.success(story ? 'История сохранена' : 'История создана')
      void client.invalidateQueries({ queryKey: ['stories'] })
      onClose()
    },
    onError: (error) => {
      const text = axios.isAxiosError(error) ? (error.response?.data as { message?: string | string[] } | undefined)?.message : undefined
      void message.error(`Не удалось сохранить${text ? `: ${Array.isArray(text) ? text.join(', ') : text}` : ''}`, 8)
    },
  })

  const submit = () => {
    const issue = problem(draft)
    if (issue) return void message.warning(issue)
    save.mutate(toInput(draft))
  }

  const range: [Dayjs | null, Dayjs | null] = [draft.startsAt ? dayjs(draft.startsAt) : null, draft.endsAt ? dayjs(draft.endsAt) : null]
  const index = Math.min(current, Math.max(0, draft.slides.length - 1))

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={story ? 'Изменить историю' : 'Новая история'}
      size="min(1040px, 100vw)"
      destroyOnHidden
      extra={
        <Space>
          <Button onClick={onClose}>Отмена</Button>
          <Button type="primary" loading={save.isPending} onClick={submit}>
            Сохранить
          </Button>
        </Space>
      }
    >
      <div className="flex flex-col-reverse gap-6 lg:flex-row">
        <div className="min-w-0 flex-1 space-y-4">
          <Card size="small" title="Плитка на главной">
            <div className="space-y-3">
              <div>
                <div className="mb-1 text-[13px] font-medium">Название</div>
                <Input value={draft.title} maxLength={40} showCount placeholder="Например: Новый сканер" onChange={(e) => set({ title: e.target.value })} />
              </div>
              <div>
                <div className="mb-1 text-[13px] font-medium">Обложка</div>
                <MediaField kind="image" value={draft.cover} onChange={(cover) => set({ cover })} hint="Квадратная или вертикальная картинка: JPG, PNG, WebP до 5 МБ" />
              </div>
            </div>
          </Card>

          <Card
            size="small"
            title={`Слайды · ${draft.slides.length} из ${MAX_SLIDES}`}
            extra={
              <Space size={4} wrap>
                <Button size="small" icon={<FileImageOutlined />} disabled={draft.slides.length >= MAX_SLIDES} onClick={() => addSlide('image')}>
                  Картинка
                </Button>
                <Button size="small" icon={<VideoCameraOutlined />} disabled={draft.slides.length >= MAX_SLIDES} onClick={() => addSlide('video')}>
                  Видео
                </Button>
                <Button size="small" icon={<FontSizeOutlined />} disabled={draft.slides.length >= MAX_SLIDES} onClick={() => addSlide('text')}>
                  Текст
                </Button>
              </Space>
            }
          >
            <div className="space-y-3">
              {draft.slides.map((s, i) => (
                <div
                  key={s.key}
                  onClickCapture={() => setCurrent(i)}
                  className={`rounded-xl border p-3 transition-colors ${i === index ? 'border-[#5b4fe0] bg-[#5b4fe0]/5' : 'border-[var(--grid)]'}`}
                >
                  <div className="mb-2 flex items-center gap-2">
                    <span className="text-[13px] font-semibold">Слайд {i + 1}</span>
                    <Tag>{TYPE_LABEL[s.type]}</Tag>
                    <div className="ml-auto flex gap-1">
                      <Tooltip title="Выше">
                        <Button size="small" type="text" icon={<ArrowUpOutlined />} disabled={i === 0} onClick={() => moveSlide(i, -1)} />
                      </Tooltip>
                      <Tooltip title="Ниже">
                        <Button size="small" type="text" icon={<ArrowDownOutlined />} disabled={i === draft.slides.length - 1} onClick={() => moveSlide(i, 1)} />
                      </Tooltip>
                      <Tooltip title="Удалить слайд">
                        <Button size="small" type="text" danger icon={<DeleteOutlined />} disabled={draft.slides.length === 1} onClick={() => removeSlide(i)} />
                      </Tooltip>
                    </div>
                  </div>

                  {s.type === 'text' ? (
                    <div className="space-y-2">
                      <Input.TextArea
                        value={s.text}
                        maxLength={400}
                        showCount
                        autoSize={{ minRows: 2, maxRows: 6 }}
                        placeholder="Текст на цветном фоне"
                        onChange={(e) => setSlide(i, { text: e.target.value })}
                      />
                      <div className="flex items-center gap-1.5">
                        <span className="mr-1 text-[12px] text-[var(--ink-2)]">Фон</span>
                        {TEXT_COLORS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            aria-label={c}
                            onClick={() => setSlide(i, { bg: c })}
                            className={`h-6 w-6 rounded-full ${s.bg === c ? 'ring-2 ring-[#5b4fe0] ring-offset-2' : ''}`}
                            style={{ backgroundColor: c }}
                          />
                        ))}
                      </div>
                    </div>
                  ) : (
                    <MediaField kind={s.type} value={s.url} onChange={(url, duration) => setSlide(i, s.type === 'video' ? { url, duration } : { url })} />
                  )}

                  <div className="mt-2 flex items-center gap-2 text-[12px] text-[var(--ink-2)]">
                    {s.type === 'video' ? (
                      <span>Показывается всё видео{s.duration ? ` — ${s.duration} с` : ''}</span>
                    ) : (
                      <>
                        <span>Показывать</span>
                        <InputNumber
                          size="small"
                          min={2}
                          max={60}
                          value={s.duration ?? null}
                          placeholder={s.type === 'text' ? 'авто' : '5'}
                          onChange={(v) => setSlide(i, { duration: v ?? undefined })}
                          className="!w-20"
                        />
                        <span>секунд</span>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card size="small" title="Кнопка внизу (необязательно)">
            <div className="flex flex-col gap-3 sm:flex-row">
              <Input
                value={draft.buttonText ?? ''}
                maxLength={30}
                placeholder="Текст: Попробовать"
                onChange={(e) => set({ buttonText: e.target.value || null })}
                className="sm:!w-56"
              />
              <AutoComplete
                value={draft.buttonUrl ?? ''}
                options={APP_LINKS}
                placeholder="Куда ведёт: /scan или https://…"
                onChange={(v: string) => set({ buttonUrl: v || null })}
                className="flex-1"
                allowClear
              />
            </div>
            <div className="mt-2 text-[12px] text-[var(--ink-2)]">Путь с «/» откроет раздел приложения, https://… — сайт в новой вкладке</div>
          </Card>

          <Card size="small" title="Показ">
            <div className="flex flex-wrap items-center gap-4">
              <DatePicker.RangePicker
                showTime={{ format: 'HH:mm' }}
                format="D MMM YYYY, HH:mm"
                allowEmpty={[true, true]}
                placeholder={['Сразу', 'Без конца']}
                value={range}
                onChange={(v) => set({ startsAt: v?.[0]?.toISOString() ?? null, endsAt: v?.[1]?.toISOString() ?? null })}
              />
              <label className="flex items-center gap-2 text-[14px]">
                <Switch checked={draft.published} onChange={(published) => set({ published })} />
                {draft.published ? 'Опубликована' : 'Черновик — ученики не видят'}
              </label>
            </div>
            <div className="mt-2 text-[12px] text-[var(--ink-2)]">Время — по часам вашего компьютера. Истории видят все ученики, тексты пока на русском</div>
          </Card>
        </div>

        <div className="lg:sticky lg:top-0 lg:w-[300px] lg:self-start">
          <div className="mb-2 text-center text-[13px] text-[var(--ink-2)]">Как увидит ученик</div>
          <StoryPreview title={draft.title} cover={draft.cover} slides={draft.slides} index={index} buttonText={draft.buttonText} />
          <div className="mt-3 flex items-center justify-center gap-3">
            <Button shape="circle" icon={<LeftOutlined />} disabled={index === 0} onClick={() => setCurrent(index - 1)} />
            <span className="text-[13px] tabular-nums">
              {index + 1} / {draft.slides.length}
            </span>
            <Button shape="circle" icon={<RightOutlined />} disabled={index >= draft.slides.length - 1} onClick={() => setCurrent(index + 1)} />
          </div>
        </div>
      </div>
    </Drawer>
  )
}
