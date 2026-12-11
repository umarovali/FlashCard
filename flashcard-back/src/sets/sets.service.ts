import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { UpdateSetDto } from './dto/update-set.dto'
import { toCardDto, withTopics } from '../common/card-shape'

@Injectable()
export class SetsService {
  constructor(private prisma: PrismaService) {}

  async findAll(userId: string, limit?: number) {
    const sets = await this.prisma.set.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      include: { _count: { select: { cards: true } } },
    })

    // Сколько карточек в каждом наборе уже помечено «знаю» — одним запросом
    const known = await this.prisma.card.groupBy({
      by: ['setId'],
      where: { set: { userId }, known: true },
      _count: { _all: true },
    })
    const knownBySet = new Map(known.map((k) => [k.setId, k._count._all]))

    return sets.map(({ _count, ...set }) => ({
      ...set,
      cardsCount: _count.cards,
      knownCount: knownBySet.get(set.id) ?? 0,
    }))
  }

  async findOne(userId: string, id: string) {
    const set = await this.prisma.set.findFirst({
      where: { id, userId },
      include: { cards: { orderBy: { position: 'asc' }, include: withTopics } },
    })
    if (!set) throw new NotFoundException('Set not found')
    return { ...set, cards: set.cards.map(toCardDto) }
  }

  async update(userId: string, id: string, dto: UpdateSetDto) {
    await this.assertOwner(userId, id)
    return this.prisma.set.update({ where: { id }, data: { title: dto.title } })
  }

  async remove(userId: string, id: string) {
    await this.assertOwner(userId, id)
    await this.prisma.set.delete({ where: { id } })
    return { success: true }
  }

  private async assertOwner(userId: string, id: string) {
    const exists = await this.prisma.set.count({ where: { id, userId } })
    if (!exists) throw new NotFoundException('Set not found')
  }
}
