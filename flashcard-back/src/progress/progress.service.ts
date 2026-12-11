import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { CreateReviewDto } from './dto/review.dto'

const TIME_ZONE = 'Asia/Bishkek'
const DAY_MS = 24 * 60 * 60 * 1000

/** Дата 'YYYY-MM-DD' в часовом поясе Оша */
const localDay = (date: Date) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(date)

@Injectable()
export class ProgressService {
  constructor(private prisma: PrismaService) {}

  async review(userId: string, { cardId, known }: CreateReviewDto) {
    const owned = await this.prisma.card.count({ where: { id: cardId, set: { userId } } })
    if (!owned) throw new NotFoundException('Card not found')

    const [, card] = await this.prisma.$transaction([
      this.prisma.review.create({ data: { userId, cardId, known } }),
      this.prisma.card.update({
        where: { id: cardId },
        data: { known, reviewCount: { increment: 1 }, lastReviewedAt: new Date() },
      }),
    ])
    return card
  }

  async stats(userId: string) {
    const [totalCards, knownCards, setsCount, days] = await Promise.all([
      this.prisma.card.count({ where: { set: { userId } } }),
      this.prisma.card.count({ where: { set: { userId }, known: true } }),
      this.prisma.set.count({ where: { userId } }),
      // createdAt хранится в UTC без зоны → сначала UTC, потом местное время
      this.prisma.$queryRaw<{ day: string }[]>`
        SELECT DISTINCT to_char(("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TIME_ZONE}, 'YYYY-MM-DD') AS day
        FROM "Review"
        WHERE "userId" = ${userId}
        ORDER BY day DESC
        LIMIT 400`,
    ])

    return {
      totalCards,
      knownCards,
      setsCount,
      streak: this.calcStreak(days.map((d) => d.day)),
      reviewedToday: days[0]?.day === localDay(new Date()),
    }
  }

  /** Сколько дней подряд (до сегодня или вчера включительно) пользователь повторял слова */
  private calcStreak(daysDesc: string[]) {
    if (!daysDesc.length) return 0
    const today = Date.parse(localDay(new Date()))
    let expected = Date.parse(daysDesc[0])
    if (today - expected > DAY_MS) return 0 // последний раз был раньше вчера

    let streak = 0
    for (const day of daysDesc) {
      if (Date.parse(day) !== expected) break
      streak += 1
      expected -= DAY_MS
    }
    return streak
  }
}
