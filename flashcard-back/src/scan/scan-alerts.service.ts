import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PrismaService } from '../prisma/prisma.service'
import { TelegramBotService } from '../auth/telegram-bot.service'
import { APP_TIMEZONE } from '../common/constants'

/** Ошибки на нашей стороне (ИИ недоступен), а не из-за фото — о них стоит знать сразу */
export const AI_FAILURE_CODES = ['AI_UNREACHABLE', 'AI_BUSY', 'AI_UNAVAILABLE', 'UNKNOWN']

const WINDOW_MS = 10 * 60_000
const THRESHOLD = 3
/** После уведомления молчим полчаса, чтобы не засыпать чат, пока сбой продолжается */
const QUIET_MS = 30 * 60_000
/** Не доставили (Telegram тоже недоступен) — пробуем раз в минуту, но не дольше 6 часов */
const RESEND_EVERY_MS = 60_000
const GIVE_UP_AFTER_MS = 6 * 3600_000

const LABELS: Record<string, string> = {
  AI_UNREACHABLE: 'нет связи с ИИ',
  AI_BUSY: 'ИИ перегружен',
  AI_UNAVAILABLE: 'ошибка ИИ',
  UNKNOWN: 'другая ошибка',
}

/**
 * Пишет администратору в Telegram (FEEDBACK_CHAT_ID), когда сканы массово не проходят:
 * 3 и больше ошибок ИИ за 10 минут.
 */
@Injectable()
export class ScanAlertsService implements OnModuleDestroy {
  private readonly logger = new Logger(ScanAlertsService.name)
  private lastAlertAt = 0
  private checking = false
  private pending?: { html: string; createdAt: number }
  private timer?: NodeJS.Timeout

  constructor(
    private config: ConfigService,
    private prisma: PrismaService,
    private bot: TelegramBotService,
  ) {}

  onModuleDestroy() {
    clearInterval(this.timer)
  }

  /** Вызывается после каждой неудачной попытки скана */
  async scanFailed(code: string) {
    if (!AI_FAILURE_CODES.includes(code) || !this.chatId) return
    if (this.checking || Date.now() - this.lastAlertAt < QUIET_MS) return
    this.checking = true
    try {
      const failures = await this.prisma.scan.findMany({
        where: {
          status: 'failed',
          errorCode: { in: AI_FAILURE_CODES },
          createdAt: { gte: new Date(Date.now() - WINDOW_MS) },
        },
        select: { errorCode: true, userId: true },
      })
      if (failures.length < THRESHOLD) return

      this.lastAlertAt = Date.now()
      const counts = new Map<string, number>()
      for (const f of failures) counts.set(f.errorCode!, (counts.get(f.errorCode!) ?? 0) + 1)
      const students = new Set(failures.map((f) => f.userId)).size
      const time = new Date().toLocaleTimeString('ru-RU', {
        timeZone: APP_TIMEZONE,
        hour: '2-digit',
        minute: '2-digit',
      })
      const html = [
        `⚠️ <b>Сканер: ${failures.length} ошибок за 10 минут</b> (${time} по Бишкеку)`,
        ...[...counts].map(([c, n]) => `• ${LABELS[c] ?? c} — ${n}`),
        `👥 Учеников: ${students}`,
        '',
        'Сервер сам повторяет запросы. Подробности — в админке, «Обучение и скан».',
      ].join('\n')
      this.pending = { html, createdAt: Date.now() }
      await this.flush()
    } catch (error) {
      this.logger.warn(`Scan alert check failed: ${(error as Error).message}`)
    } finally {
      this.checking = false
    }
  }

  private get chatId() {
    return this.config.get<string>('FEEDBACK_CHAT_ID')
  }

  private async flush() {
    const pending = this.pending
    const chatId = this.chatId
    if (!pending || !chatId) return this.stopResending()
    if (Date.now() - pending.createdAt > GIVE_UP_AFTER_MS) {
      this.pending = undefined
      return this.stopResending()
    }
    try {
      await this.bot.notify(chatId, pending.html)
      this.pending = undefined
      this.stopResending()
      this.logger.log('Scan failure alert sent')
    } catch (error) {
      this.logger.warn(`Scan alert not delivered yet: ${(error as Error).message}`)
      if (!this.timer) {
        this.timer = setInterval(() => void this.flush(), RESEND_EVERY_MS)
        this.timer.unref()
      }
    }
  }

  private stopResending() {
    clearInterval(this.timer)
    this.timer = undefined
  }
}
