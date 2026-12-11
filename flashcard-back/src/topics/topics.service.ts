import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { AiService } from '../ai/ai.service'
import { TOPIC_KEYS, type TopicKey } from '../common/topics'
import type { Translation } from '../common/constants'
import { toCardDto, withTopics } from '../common/card-shape'
import { CreateTopicDto, UpdateTopicDto } from './dto/topic.dto'

/** Сколько слов отправлять модели за раз при разметке старых карточек */
const CLASSIFY_BATCH = 100

@Injectable()
export class TopicsService {
  private readonly logger = new Logger(TopicsService.name)

  constructor(
    private prisma: PrismaService,
    private ai: AiService,
  ) {}

  /** id готовых тем пользователя по ключу; недостающие создаются */
  async ensureBuiltin(userId: string, keys: TopicKey[]) {
    const unique = [...new Set(keys)]
    if (!unique.length) return new Map<TopicKey, string>()
    await this.prisma.topic.createMany({
      data: unique.map((key) => ({ userId, key })),
      skipDuplicates: true,
    })
    const topics = await this.prisma.topic.findMany({ where: { userId, key: { in: unique } } })
    return new Map(topics.map((t) => [t.key as TopicKey, t.id]))
  }

  /**
   * Темы со счётчиками. Готовые без слов не показываем — они появятся, когда в них попадёт слово.
   * Порядок: свои (новые сверху), затем готовые в порядке списка, «Общие слова» в конце.
   */
  async list(userId: string) {
    const [topics, known] = await Promise.all([
      this.prisma.topic.findMany({
        where: { userId },
        include: { _count: { select: { cards: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.topic.findMany({
        where: { userId },
        select: { id: true, _count: { select: { cards: { where: { known: true } } } } },
      }),
    ])
    const knownById = new Map(known.map((k) => [k.id, k._count.cards]))
    const order = (key: string | null) => (key ? TOPIC_KEYS.indexOf(key as TopicKey) : -1)

    return topics
      .filter((t) => !t.key || t._count.cards > 0)
      .sort((a, b) => order(a.key) - order(b.key))
      .map(({ _count, ...t }) => ({
        ...t,
        cardsCount: _count.cards,
        knownCount: knownById.get(t.id) ?? 0,
      }))
  }

  async findOne(userId: string, id: string) {
    const topic = await this.prisma.topic.findFirst({
      where: { id, userId },
      include: {
        cards: {
          include: withTopics,
          orderBy: [{ createdAt: 'desc' }, { position: 'asc' }],
        },
      },
    })
    if (!topic) throw new NotFoundException('Topic not found')
    return { ...topic, cards: topic.cards.map(toCardDto) }
  }

  create(userId: string, dto: CreateTopicDto) {
    return this.prisma.topic.create({ data: { userId, ...dto } })
  }

  /** Готовую тему можно только скрыть или вернуть; свою — переименовать, сменить иконку и цвет */
  async update(userId: string, id: string, dto: UpdateTopicDto) {
    const topic = await this.getOwned(userId, id)
    if (topic.key && (dto.name || dto.icon || dto.color)) {
      throw new BadRequestException({
        code: 'TOPIC_BUILTIN',
        message: 'Built-in topics can only be hidden',
      })
    }
    return this.prisma.topic.update({ where: { id }, data: dto })
  }

  /** Удаляется только тема — слова остаются в своих наборах */
  async remove(userId: string, id: string) {
    const topic = await this.getOwned(userId, id)
    if (topic.key) {
      throw new BadRequestException({
        code: 'TOPIC_BUILTIN',
        message: 'Built-in topics can only be hidden',
      })
    }
    await this.prisma.topic.delete({ where: { id } })
    return { success: true }
  }

  async addCards(userId: string, id: string, cardIds: string[]) {
    await this.getOwned(userId, id)
    const owned = await this.prisma.card.findMany({
      where: { id: { in: cardIds }, set: { userId } },
      select: { id: true },
    })
    await this.prisma.topic.update({ where: { id }, data: { cards: { connect: owned } } })
    return { added: owned.length }
  }

  async removeCard(userId: string, id: string, cardId: string) {
    await this.getOwned(userId, id)
    await this.prisma.topic.update({
      where: { id },
      data: { cards: { disconnect: { id: cardId } } },
    })
    return { success: true }
  }

  /**
   * Разметка старых карточек (созданных до тем): слова без единой темы получают готовую тему от ИИ.
   * Запускается скриптом `npm run topics:backfill`.
   */
  async classifyUntagged(userId: string) {
    const cards = await this.prisma.card.findMany({
      where: { set: { userId }, topics: { none: {} } },
      select: { id: true, word: true, translation: true },
    })
    let tagged = 0
    for (let i = 0; i < cards.length; i += CLASSIFY_BATCH) {
      const batch = cards.slice(i, i + CLASSIFY_BATCH)
      const topics = await this.ai.classifyTopics(
        batch.map((c, index) => ({
          id: index,
          word: c.word,
          translation: (c.translation as Translation).ru,
        })),
        userId,
      )
      const ids = await this.ensureBuiltin(userId, [...topics.values()])
      const byTopic = new Map<string, { id: string }[]>()
      for (const [index, key] of topics) {
        const topicId = ids.get(key)
        const card = batch[index]
        if (!topicId || !card) continue
        byTopic.set(topicId, [...(byTopic.get(topicId) ?? []), { id: card.id }])
      }
      await this.prisma.$transaction(
        [...byTopic].map(([topicId, connect]) =>
          this.prisma.topic.update({ where: { id: topicId }, data: { cards: { connect } } }),
        ),
      )
      tagged += [...byTopic.values()].reduce((sum, list) => sum + list.length, 0)
      this.logger.log(`User ${userId}: tagged ${tagged}/${cards.length} cards`)
    }
    return { total: cards.length, tagged }
  }

  private async getOwned(userId: string, id: string) {
    const topic = await this.prisma.topic.findFirst({ where: { id, userId } })
    if (!topic) throw new NotFoundException('Topic not found')
    return topic
  }
}
