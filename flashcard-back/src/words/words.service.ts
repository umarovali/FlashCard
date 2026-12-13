import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import { AiService } from '../ai/ai.service'
import { startOfToday, type TranslationLang } from '../common/constants'
import type { WordEntry } from './word-entry.schema'

/** Сколько новых статей ученик может открыть за день; готовые из базы — без лимита. 0 в .env — без лимита */
const DEFAULT_DAILY_LIMIT = 30

/** Ключ статьи: регистр и лишние пробелы не важны */
export const normalizeWord = (word: string) => word.trim().toLowerCase().replace(/\s+/g, ' ')

/**
 * «Подробнее» о слове. Статья общая для всех учеников: ИИ пишет её при первом открытии,
 * дальше она берётся из базы — бесплатно и сразу.
 */
@Injectable()
export class WordsService {
  /** Одно и то же слово, открытое двумя учениками одновременно, генерируем один раз */
  private readonly inFlight = new Map<string, Promise<WordEntry>>()

  constructor(
    private prisma: PrismaService,
    private ai: AiService,
    private config: ConfigService,
  ) {}

  private get dailyLimit() {
    const value = this.config.get<string>('WORD_LIMIT_DAILY')
    return value === undefined || value === ''
      ? DEFAULT_DAILY_LIMIT
      : Math.max(0, Number(value) || 0)
  }

  async details(userId: string, cardId: string, lang: TranslationLang) {
    const card = await this.prisma.card.findFirst({
      where: { id: cardId, set: { userId } },
      select: { word: true },
    })
    if (!card) throw new NotFoundException('Card not found')

    const word = normalizeWord(card.word)
    const cached = await this.prisma.wordEntry.findUnique({ where: { word_lang: { word, lang } } })
    if (cached) return { cached: true, entry: cached.data as unknown as WordEntry }

    const key = `${word}|${lang}`
    let job = this.inFlight.get(key)
    if (!job) {
      await this.assertLimit(userId)
      job = this.generate(word, lang, userId).finally(() => this.inFlight.delete(key))
      this.inFlight.set(key, job)
    }
    return { cached: false, entry: await job }
  }

  private async generate(word: string, lang: TranslationLang, userId: string) {
    const entry = await this.ai.wordEntry(word, lang, userId)
    const data = entry as unknown as Prisma.InputJsonValue
    // upsert: статью мог только что записать другой сервер
    await this.prisma.wordEntry.upsert({
      where: { word_lang: { word, lang } },
      create: { word, lang, data },
      update: {},
    })
    return entry
  }

  /** Лимит считаем по запросам к ИИ: статьи из базы его не тратят */
  private async assertLimit(userId: string) {
    const limit = this.dailyLimit
    if (!limit) return
    const used = await this.prisma.aiUsage.count({
      where: { userId, kind: 'word', createdAt: { gte: startOfToday() } },
    })
    if (used >= limit) {
      throw new ForbiddenException({
        code: 'WORD_LIMIT_DAILY',
        message: 'Daily word details limit reached',
      })
    }
  }
}
