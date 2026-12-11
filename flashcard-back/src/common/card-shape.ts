import type { Card } from '@prisma/client'

/** Подключить к карточке id её тем — фронту нужен только список id */
export const withTopics = { topics: { select: { id: true } } } as const

/** Карточка для фронта: вместо [{ id }] — плоский topicIds */
export const toCardDto = <T extends Card & { topics: { id: string }[] }>({
  topics,
  ...card
}: T) => ({
  ...card,
  topicIds: topics.map((t) => t.id),
})
