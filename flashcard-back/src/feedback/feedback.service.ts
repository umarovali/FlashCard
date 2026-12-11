import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import sharp from 'sharp'
import { PrismaService } from '../prisma/prisma.service'
import { TelegramBotService } from '../auth/telegram-bot.service'
import type { FeedbackDto, FeedbackType } from './dto/feedback.dto'

const TITLES: Record<FeedbackType, string> = {
  bug: '🐞 Ошибка',
  idea: '💡 Идея',
  question: '❓ Вопрос',
}

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** «Сообщить об ошибке»: текст и до 5 фото уходят администратору в Telegram-бота */
@Injectable()
export class FeedbackService {
  private readonly logger = new Logger(FeedbackService.name)

  constructor(
    private config: ConfigService,
    private prisma: PrismaService,
    private bot: TelegramBotService,
  ) {}

  async send(userId: string, dto: FeedbackDto, files: Express.Multer.File[], userAgent?: string) {
    const chatId = this.config.get<string>('FEEDBACK_CHAT_ID')
    if (!chatId || !this.bot.enabled) {
      throw new ServiceUnavailableException({
        code: 'FEEDBACK_UNAVAILABLE',
        message: 'Feedback is not configured',
      })
    }

    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: { firstName: true, lastName: true, phone: true },
    })
    const lines: (string | undefined)[] = [
      `<b>${TITLES[dto.type]}</b>`,
      `👤 ${escape(`${user.firstName} ${user.lastName}`)} · ${escape(user.phone)}`,
      dto.context && `📍 ${escape(dto.context)}`,
      userAgent && `📱 <i>${escape(shortAgent(userAgent))}</i>`,
      '',
      escape(dto.text),
    ]
    const html = lines.filter((l) => l !== undefined).join('\n')

    // Фото с телефона: поворачиваем по EXIF и уменьшаем — Telegram и так сожмёт, а грузить быстрее
    const photos: (Buffer | null)[] = await Promise.all(
      files.map((f): Promise<Buffer | null> =>
        sharp(f.buffer)
          .rotate()
          .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 85 })
          .toBuffer()
          .catch(() => null),
      ),
    )

    try {
      await this.bot.sendReport(
        chatId,
        html,
        photos.filter((p): p is Buffer => p !== null),
      )
    } catch (error) {
      this.logger.error(`Cannot deliver feedback: ${(error as Error).message}`)
      throw new ServiceUnavailableException({
        code: 'FEEDBACK_UNAVAILABLE',
        message: 'Cannot deliver feedback',
      })
    }
    this.logger.log(`Feedback (${dto.type}) from ${userId}, ${files.length} photo(s)`)
    return { ok: true }
  }
}

/** Из длинного User-Agent — только система и браузер */
function shortAgent(ua: string) {
  const os = /Android [\d.]+|iPhone OS [\d_]+|Windows NT [\d.]+|Mac OS X [\d_]+/
    .exec(ua)?.[0]
    ?.replace(/_/g, '.')
  const browser = /(YaBrowser|SamsungBrowser|Edg|OPR|Firefox|CriOS|Chrome|Version)\/[\d.]+/.exec(
    ua,
  )?.[0]
  const inApp = /Telegram|Instagram|FBAN/.exec(ua)?.[0]
  return [os, browser, inApp].filter(Boolean).join(' · ') || ua.slice(0, 120)
}
