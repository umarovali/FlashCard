import {
  BadRequestException,
  HttpException,
  Injectable,
  UnprocessableEntityException,
} from '@nestjs/common'
import sharp from 'sharp'
import { PrismaService } from '../prisma/prisma.service'
import { AiService, type ScanAttempt } from '../ai/ai.service'
import { TopicsService } from '../topics/topics.service'
import { toCardDto, withTopics } from '../common/card-shape'
import { ScanDto } from './scan.dto'
import { ScanLimitsService } from './scan-limits.service'
import { ScanAlertsService } from './scan-alerts.service'

/** Сколько помним снимок после ответа: повтор в это время вернёт тот же набор */
const REQUEST_TTL_MS = 10 * 60_000

type ScanResult = Awaited<ReturnType<ScanService['createSet']>>

@Injectable()
export class ScanService {
  /** userId:requestId → идущий или завершённый скан */
  private requests = new Map<string, { result: Promise<ScanResult>; expiresAt: number }>()

  constructor(
    private prisma: PrismaService,
    private ai: AiService,
    private topics: TopicsService,
    private limits: ScanLimitsService,
    private alerts: ScanAlertsService,
  ) {}

  /**
   * Пока ИИ читает фото (~15 с), ученик может нажать кнопку ещё раз. Запросы с тем же requestId
   * ждут первый и получают тот же набор, а не создают дубликаты.
   */
  scan(userId: string, file: Express.Multer.File, dto: ScanDto) {
    if (!dto.requestId) return this.recorded(userId, file, dto)

    const now = Date.now()
    for (const [key, req] of this.requests) if (now > req.expiresAt) this.requests.delete(key)

    const key = `${userId}:${dto.requestId}`
    const existing = this.requests.get(key)
    if (existing) return existing.result

    const result = this.recorded(userId, file, dto)
    this.requests.set(key, { result, expiresAt: now + REQUEST_TTL_MS })
    // Ошибку не запоминаем — ученик сможет повторить с тем же снимком
    result.catch(() => this.requests.delete(key))
    return result
  }

  /**
   * Лимит проверяем до обращения к ИИ; каждую попытку записываем — удачные идут в лимит,
   * все вместе — в аналитику (сколько сканов не удаётся и почему)
   */
  private async recorded(userId: string, file: Express.Multer.File, dto: ScanDto) {
    await this.limits.assert(userId)
    const startedAt = Date.now()
    const attempt: ScanAttempt = { count: 0 }
    const save = (data: {
      status: 'ok' | 'failed'
      errorCode?: string
      errorDetail?: string
      cardsCount?: number
    }) =>
      this.prisma.scan
        .create({
          data: { userId, durationMs: Date.now() - startedAt, attempts: attempt.count, ...data },
        })
        .catch(() => undefined) // запись для статистики не должна ломать сам скан

    try {
      const set = await this.createSet(userId, file, dto, attempt)
      await save({ status: 'ok', cardsCount: set.cards.length })
      return set
    } catch (error) {
      const response = error instanceof HttpException ? error.getResponse() : undefined
      const code =
        typeof response === 'object' && response && 'code' in response
          ? String(response.code)
          : 'UNKNOWN'
      const detail =
        attempt.detail ?? (code === 'UNKNOWN' ? (error as Error).message?.slice(0, 300) : undefined)
      await save({ status: 'failed', errorCode: code, errorDetail: detail })
      void this.alerts.scanFailed(code)
      throw error
    }
  }

  private async createSet(
    userId: string,
    file: Express.Multer.File,
    dto: ScanDto,
    attempt: ScanAttempt,
  ) {
    if (dto.rangeFrom && dto.rangeTo && dto.rangeFrom > dto.rangeTo) {
      throw new BadRequestException({
        code: 'RANGE_INVALID',
        message: 'rangeFrom must be less than or equal to rangeTo',
      })
    }

    const image = await this.normalizeImage(file.buffer)
    const result = await this.ai.extractCards(
      image,
      { from: dto.rangeFrom, to: dto.rangeTo },
      userId,
      attempt,
    )

    // Модель уже просили взять только диапазон, но фильтруем ещё раз — детерминированно
    const from = dto.rangeFrom ?? 1
    const to = dto.rangeTo ?? Number.MAX_SAFE_INTEGER
    const cards = result.cards.filter((c) => c.number >= from && c.number <= to && c.word.trim())

    if (!cards.length) {
      throw new UnprocessableEntityException({
        code: 'NO_WORDS',
        message: 'No English words found on the photo',
      })
    }

    // Тема от ИИ — готовая тема пользователя; создаём те, которых у него ещё нет
    const topicIds = await this.topics.ensureBuiltin(
      userId,
      cards.map((c) => c.topic),
    )

    const set = await this.prisma.set.create({
      data: {
        userId,
        title: dto.title || result.title || 'Новый набор',
        rangeFrom: dto.rangeFrom,
        rangeTo: dto.rangeTo,
        cards: {
          create: cards.map((c, i) => ({
            word: c.word.trim(),
            transcription: c.transcription,
            partOfSpeech: c.partOfSpeech,
            unitNumber: c.unit,
            translation: c.translation,
            position: i,
            topics: { connect: { id: topicIds.get(c.topic)! } },
          })),
        },
      },
      include: { cards: { orderBy: { position: 'asc' }, include: withTopics } },
    })
    return { ...set, cards: set.cards.map(toCardDto) }
  }

  /** Поворот по EXIF, уменьшение до 2000px и JPEG — меньше токенов и быстрее ответ */
  private async normalizeImage(buffer: Buffer) {
    try {
      return await sharp(buffer)
        .rotate()
        .resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 85 })
        .toBuffer()
    } catch {
      throw new BadRequestException({
        code: 'BAD_IMAGE',
        message: 'Unsupported or corrupted image',
      })
    }
  }
}
