import { Injectable, NotFoundException } from '@nestjs/common'
import { Prisma, type Card } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { CardsQueryDto, UpdateCardDto } from './dto/card.dto'
import { toCardDto, withTopics } from '../common/card-shape'
import { EventsService } from '../events/events.service'

@Injectable()
export class CardsService {
  constructor(
    private prisma: PrismaService,
    private events: EventsService,
  ) {}

  async findAll(userId: string, q: CardsQueryDto) {
    const where: Prisma.CardWhereInput = {
      set: { userId },
      ...(q.setId && { setId: q.setId }),
      ...(q.partOfSpeech && { partOfSpeech: q.partOfSpeech }),
      ...(q.known !== undefined && { known: q.known }),
      ...(q.search && { word: { contains: q.search, mode: 'insensitive' } }),
    }
    const cards = await this.prisma.card.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { position: 'asc' }],
      take: q.limit ?? 100,
      include: withTopics,
    })
    return cards.map(toCardDto)
  }

  async update(userId: string, id: string, { topicIds, ...dto }: UpdateCardDto) {
    await this.assertOwner(userId, id)
    const before = await this.prisma.card.findUniqueOrThrow({ where: { id } })
    if (topicIds?.length) {
      const owned = await this.prisma.topic.count({ where: { id: { in: topicIds }, userId } })
      if (owned !== new Set(topicIds).size) throw new NotFoundException('Topic not found')
    }
    const card = await this.prisma.card.update({
      where: { id },
      data: {
        ...dto,
        translation: dto.translation ? { ...dto.translation } : undefined,
        // Список тем целиком: что не передали — убирается
        topics: topicIds ? { set: topicIds.map((topicId) => ({ id: topicId })) } : undefined,
      },
      include: withTopics,
    })
    this.trackEdit(userId, before, card)
    return toCardDto(card)
  }

  /**
   * Ученик исправил то, что распознал ИИ (слово, транскрипцию, перевод) — для аналитики
   * качества скана. Темы и «выучено» сюда не относятся.
   */
  private trackEdit(userId: string, before: Card, after: Card) {
    const fields: string[] = []
    for (const key of ['word', 'transcription', 'partOfSpeech'] as const) {
      if ((before[key] ?? '') !== (after[key] ?? '')) fields.push(key)
    }
    const was = (before.translation ?? {}) as Record<string, string | undefined>
    const now = (after.translation ?? {}) as Record<string, string | undefined>
    for (const lang of ['ru', 'kg', 'uz']) {
      if ((was[lang] ?? '') !== (now[lang] ?? '')) fields.push(`translation.${lang}`)
    }
    if (!fields.length) return
    const ageHours = Math.round((Date.now() - before.createdAt.getTime()) / 3600_000)
    this.events.record(userId, 'card_edit', { fields, ageHours })
  }

  async remove(userId: string, id: string) {
    await this.assertOwner(userId, id)
    await this.prisma.card.delete({ where: { id } })
    return { success: true }
  }

  async assertOwner(userId: string, id: string) {
    const exists = await this.prisma.card.count({ where: { id, set: { userId } } })
    if (!exists) throw new NotFoundException('Card not found')
  }
}
