import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { AiService, type AnswerToGrade, type Verdict } from '../ai/ai.service'
import type { Translation } from '../common/constants'
import { gradeLocally, scorePercent } from './grade'
import { parseUnit, unitInRange } from './units'
import { CreateQuizResultDto, QuizCardsQueryDto } from './dto/quiz.dto'
import { toCardDto, withTopics } from '../common/card-shape'

/** Одно слово в сохранённом результате */
export interface QuizResultItem {
  cardId: string
  word: string
  transcription: string | null
  partOfSpeech: string
  reversed: boolean
  /** Что показали ученику */
  prompt: string
  /** Правильный ответ из карточки */
  expected: string
  /** Что написал ученик (только диктант) */
  answer: string | null
  verdict: Verdict
  /** Вердикт вынесла модель, а не простая проверка */
  byAi: boolean
  /** Ученик сам отметил «я ответил правильно» */
  accepted: boolean
}

const shuffle = <T>(arr: T[]) => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

@Injectable()
export class QuizService {
  constructor(
    private prisma: PrismaService,
    private ai: AiService,
  ) {}

  /** Юниты, которые есть в карточках пользователя: диапазон и число слов */
  async units(userId: string) {
    const groups = await this.prisma.card.groupBy({
      by: ['unitNumber'],
      where: { set: { userId }, unitNumber: { not: null } },
      _count: { _all: true },
    })
    return groups
      .map((g) => ({ ...parseUnit(g.unitNumber), count: g._count._all }))
      .filter((g): g is { from: number; to: number; count: number } => g.from !== undefined)
      .sort((a, b) => a.from - b.from || a.to - b.to)
  }

  /** Карточки из выбранных наборов и/или юнитов (без фильтра по темам) */
  private async source(userId: string, q: QuizCardsQueryDto) {
    const cards = await this.prisma.card.findMany({
      where: {
        set: { userId },
        ...(q.setIds?.length && { setId: { in: q.setIds } }),
        ...(q.cardIds?.length && { id: { in: q.cardIds } }),
      },
      include: withTopics,
    })
    const byUnit =
      q.unitFrom !== undefined || q.unitTo !== undefined
        ? cards.filter((c) => unitInRange(c.unitNumber, q.unitFrom, q.unitTo))
        : cards
    return byUnit.map(toCardDto)
  }

  private byTopics<T extends { topicIds: string[] }>(cards: T[], topicIds?: string[]) {
    if (!topicIds?.length) return cards
    const wanted = new Set(topicIds)
    return cards.filter((c) => c.topicIds.some((id) => wanted.has(id)))
  }

  /** Случайные карточки из выбранных наборов и/или юнитов, при выборе тем — только из них */
  async cards(userId: string, q: QuizCardsQueryDto) {
    const cards = this.byTopics(await this.source(userId, q), q.topicIds)
    return shuffle(cards).slice(0, q.count ?? cards.length)
  }

  /**
   * Сколько слов попадёт в тест: всего (с учётом тем) и по каждой теме в выбранных наборах/юнитах —
   * чтобы показать числа рядом с темами и не дать выбрать пустую
   */
  async pool(userId: string, q: QuizCardsQueryDto) {
    const cards = await this.source(userId, q)
    const byTopic = new Map<string, number>()
    for (const card of cards) {
      for (const id of card.topicIds) byTopic.set(id, (byTopic.get(id) ?? 0) + 1)
    }
    return {
      total: this.byTopics(cards, q.topicIds).length,
      topics: [...byTopic].map(([id, count]) => ({ id, count })),
    }
  }

  /** Проверяет ответы, записывает прогресс карточек и сохраняет результат */
  async create(userId: string, dto: CreateQuizResultDto) {
    const ids = [...new Set(dto.items.map((i) => i.cardId))]
    const cards = await this.prisma.card.findMany({ where: { id: { in: ids }, set: { userId } } })
    if (cards.length !== ids.length) {
      throw new NotFoundException({ code: 'CARDS_NOT_FOUND', message: 'Some cards were not found' })
    }
    const byId = new Map(cards.map((c) => [c.id, c]))
    const isDictation = dto.mode === 'dictation'

    const toAi: AnswerToGrade[] = []
    const items: QuizResultItem[] = dto.items.map((item, index) => {
      const card = byId.get(item.cardId)!
      const translation = card.translation as Translation
      const lang = translation[dto.lang] ? dto.lang : 'ru'
      const meaning = translation[lang] ?? translation.ru
      const expected = item.reversed ? card.word : meaning

      let verdict: Verdict | null
      if (isDictation) {
        const answer = item.answer ?? ''
        verdict = gradeLocally(answer, expected, item.reversed)
        // Синонимы перевода решает модель. Английское слово должно быть именно то, что в карточке
        if (verdict === null && !item.reversed) {
          toAi.push({ id: index, word: card.word, lang, expected: meaning, answer })
        }
      } else {
        if (item.known === undefined) {
          throw new BadRequestException({
            code: 'BAD_ITEM',
            message: 'known is required in test mode',
          })
        }
        verdict = item.known ? 'correct' : 'wrong'
      }

      return {
        cardId: card.id,
        word: card.word,
        transcription: card.transcription,
        partOfSpeech: card.partOfSpeech,
        reversed: item.reversed,
        prompt: item.reversed ? meaning : card.word,
        expected,
        answer: isDictation ? (item.answer ?? '') : null,
        verdict: verdict ?? 'wrong',
        byAi: false,
        accepted: false,
      }
    })

    const aiVerdicts = await this.ai.gradeAnswers(toAi, userId)
    for (const [index, verdict] of aiVerdicts) {
      items[index].verdict = verdict
      items[index].byAi = true
    }

    // Прогресс как в режиме «Учить»: опечатка — слово знает
    const knownIds = items.filter((i) => i.verdict !== 'wrong').map((i) => i.cardId)
    const unknownIds = items.filter((i) => i.verdict === 'wrong').map((i) => i.cardId)
    const now = new Date()
    const updateCards = (cardIds: string[], known: boolean) =>
      this.prisma.card.updateMany({
        where: { id: { in: cardIds } },
        data: { known, reviewCount: { increment: 1 }, lastReviewedAt: now },
      })

    const [, , , result] = await this.prisma.$transaction([
      this.prisma.review.createMany({
        data: items.map((i) => ({ userId, cardId: i.cardId, known: i.verdict !== 'wrong' })),
      }),
      updateCards(unknownIds, false),
      // Если одно слово попалось дважды и хоть раз ответ верный — считаем, что знает
      updateCards(knownIds, true),
      this.prisma.quizResult.create({
        data: {
          userId,
          mode: dto.mode,
          direction: dto.direction ?? (dto.bothWays ? 'mixed' : 'forward'),
          lang: dto.lang,
          total: items.length,
          score: scorePercent(items.map((i) => i.verdict)),
          items: items as unknown as Prisma.InputJsonValue,
        },
      }),
    ])
    return result
  }

  /** Последние результаты — без списка слов */
  list(userId: string, limit = 20) {
    return this.prisma.quizResult.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: limit,
      omit: { items: true },
    })
  }

  async findOne(userId: string, id: string) {
    const result = await this.prisma.quizResult.findFirst({ where: { id, userId } })
    if (!result) throw new NotFoundException('Result not found')
    return result
  }

  /** «Я ответил правильно»: засчитываем слово, пересчитываем итог и отмечаем карточку выученной */
  async accept(userId: string, id: string, index: number) {
    const result = await this.findOne(userId, id)
    const items = result.items as unknown as QuizResultItem[]
    const item = items[index]
    if (!item) throw new NotFoundException('Item not found')
    if (item.verdict === 'correct') return result

    items[index] = { ...item, verdict: 'correct', accepted: true }
    const [updated] = await this.prisma.$transaction([
      this.prisma.quizResult.update({
        where: { id },
        data: {
          score: scorePercent(items.map((i) => i.verdict)),
          items: items as unknown as Prisma.InputJsonValue,
        },
      }),
      // Карточку могли удалить — тогда просто ничего не обновится
      this.prisma.card.updateMany({
        where: { id: item.cardId, set: { userId } },
        data: { known: true },
      }),
    ])
    return updated
  }
}
