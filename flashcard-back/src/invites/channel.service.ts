import { Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { Api, GrammyError } from 'grammy'
import { PrismaService } from '../prisma/prisma.service'

const escape = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/**
 * Пост с кодами приглашения в Telegram-канале (TELEGRAM_CHANNEL, например @flashcard_kg).
 * Бот публикует коды и при каждой регистрации переписывает пост: занятые коды зачёркнуты,
 * внизу — сколько мест осталось. Бот должен быть админом канала с правом публикации и редактирования.
 */
@Injectable()
export class ChannelService {
  private readonly logger = new Logger(ChannelService.name)
  private readonly api?: Api
  private readonly channel?: string

  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {
    const token = config.get<string>('TELEGRAM_BOT_TOKEN')
    this.channel = config.get<string>('TELEGRAM_CHANNEL') || undefined
    if (token && this.channel) {
      // Как и бот входа: через прокси, если сервер не достаёт до Telegram напрямую
      this.api = new Api(token, { apiRoot: config.get<string>('TELEGRAM_API_ROOT') || undefined, timeoutSeconds: 30 })
    }
  }

  get enabled() {
    return Boolean(this.api)
  }

  private get appUrl() {
    const url = this.config.get<string>('APP_URL') || (this.config.get<string>('CORS_ORIGIN') ?? '').split(',')[0]
    return url.replace(/\/$/, '')
  }

  private render(invites: { code: string; usedCount: number; maxUses: number }[]) {
    const total = invites.reduce((n, i) => n + i.maxUses, 0)
    const left = invites.reduce((n, i) => n + Math.max(0, i.maxUses - i.usedCount), 0)
    const url = this.appUrl
    const lines = invites.map((i, k) =>
      i.usedCount >= i.maxUses ? `${k + 1}. <s>${escape(i.code)}</s> ✅` : `${k + 1}. <code>${escape(i.code)}</code>`,
    )
    return [
      '🎟 <b>Места на тест FlashCard</b>',
      '',
      'Возьмите свободный код (нажмите — скопируется) и зарегистрируйтесь:',
      url ? `👉 ${escape(url.replace(/^https?:\/\//, ''))}` : '',
      '',
      ...lines,
      '',
      left > 0
        ? `⏳ Осталось мест: <b>${left} из ${total}</b>\n❌ Зачёркнутый код уже занят — берите следующий`
        : '🔥 <b>Все места заняты!</b> Следите за каналом — скоро новые коды',
    ]
      .filter((l, i, a) => !(l === '' && a[i - 1] === ''))
      .join('\n')
  }

  /** Опубликовать коды отдельным постом; вернёт id сообщения */
  async publish(codes: string[]) {
    if (!this.api || !this.channel) throw new Error('TELEGRAM_CHANNEL is not configured')
    const invites = await this.prisma.inviteCode.findMany({
      where: { code: { in: codes } },
      orderBy: [{ createdAt: 'asc' }, { code: 'asc' }],
    })
    const message = await this.api.sendMessage(this.channel, this.render(invites), {
      parse_mode: 'HTML',
      link_preview_options: { is_disabled: true },
    })
    await this.prisma.inviteCode.updateMany({
      where: { code: { in: codes } },
      data: { channelMessageId: message.message_id },
    })
    return message.message_id
  }

  /** Переписать пост, где опубликован код. Ошибки только в лог — регистрацию они не ломают */
  async refresh(code: string) {
    if (!this.api || !this.channel) return
    try {
      const invite = await this.prisma.inviteCode.findUnique({ where: { code } })
      if (!invite?.channelMessageId) return
      const invites = await this.prisma.inviteCode.findMany({
        where: { channelMessageId: invite.channelMessageId },
        orderBy: [{ createdAt: 'asc' }, { code: 'asc' }],
      })
      await this.api.editMessageText(this.channel, invite.channelMessageId, this.render(invites), {
        parse_mode: 'HTML',
        link_preview_options: { is_disabled: true },
      })
    } catch (error) {
      if (error instanceof GrammyError && error.description.includes('message is not modified')) return
      this.logger.warn(`Channel post not updated: ${(error as Error).message}`)
    }
  }
}
