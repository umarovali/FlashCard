import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { randomBytes } from 'crypto'
import {
  Bot,
  GrammyError,
  HttpError,
  InputFile,
  InputMediaBuilder,
  Keyboard,
  type Context,
} from 'grammy'
import { PrismaService } from '../prisma/prisma.service'
import { OtpStore, OTP_TTL_MS } from './otp.store'
import { botText, type BotLang } from './telegram-bot.texts'
import { withRetry } from '../common/retry'

/** Ссылка t.me/бот?start=… действует столько же, сколько код */
const LINK_TTL_MS = OTP_TTL_MS

interface StartLink {
  phone: string
  lang: BotLang
  expiresAt: number
}

/** Ответ бота: текст, язык (для подписи кнопки) и что сделать с клавиатурой */
type Reply = { text: string; lang: BotLang; keyboard?: 'contact' | 'remove' }

export type Delivery = { channel: 'telegram' } | { channel: 'telegram-link'; link: string }

/**
 * Бесплатная доставка кодов через собственного Telegram-бота.
 * Первый раз: приложение даёт ссылку на бота → ученик жмёт «Запустить» и «Поделиться номером» →
 * Telegram сам сообщает номер аккаунта → если он совпал с введённым, бот присылает код.
 * Дальше бот знает чат этого номера и шлёт коды сразу.
 */
@Injectable()
export class TelegramBotService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelegramBotService.name)
  private bot?: Bot
  /** start-параметр ссылки → какой номер ученик ввёл в приложении */
  private links = new Map<string, StartLink>()
  /** чат → start-параметр, с которым ученик открыл бота */
  private pendingChats = new Map<string, string>()
  private stopped = false

  constructor(
    private config: ConfigService,
    private prisma: PrismaService,
    private otp: OtpStore,
  ) {}

  get enabled() {
    return Boolean(this.bot)
  }

  async onModuleInit() {
    const token = this.config.get<string>('TELEGRAM_BOT_TOKEN')
    if (!token) return

    // TELEGRAM_API_ROOT — прокси к api.telegram.org, если сервер не может достучаться до Telegram напрямую
    const apiRoot = this.config.get<string>('TELEGRAM_API_ROOT') || undefined
    const bot = new Bot(token, { client: { apiRoot, timeoutSeconds: 60 } })
    bot.command('start', (ctx) => this.send(ctx, this.handleStart(ctx)))
    bot.on('message:contact', async (ctx) => {
      const { contact } = ctx.message
      const reply = await this.handleContact(
        String(ctx.chat.id),
        ctx.from.id,
        contact,
        ctx.from.language_code,
      )
      await this.send(ctx, reply)
    })
    // Любое другое сообщение — подсказка, что делать
    bot.on('message', (ctx) => {
      const lang = langOf(ctx.from.language_code)
      return this.send(ctx, { text: botText(lang).help, lang })
    })
    bot.catch((err) => this.logger.error(`Bot handler error: ${err.message}`))

    // Не ждём Telegram: если он недоступен, сервер всё равно должен запуститься.
    // Пока бот не подключён, send-otp отвечает «доставка не настроена» (503).
    void this.connect(bot)
  }

  private async connect(bot: Bot) {
    while (!this.stopped) {
      try {
        await bot.init()
        break
      } catch (error) {
        if (error instanceof GrammyError && error.error_code === 401) {
          this.logger.error('TELEGRAM_BOT_TOKEN is invalid')
          return
        }
        this.logger.warn(`Telegram is unreachable: ${(error as Error).message}. Retrying in 30s`)
        await new Promise((r) => setTimeout(r, 30_000))
      }
    }
    if (this.stopped) return
    this.bot = bot
    this.logger.log(`Telegram bot @${bot.botInfo.username} is running`)
    await this.poll(bot)
  }

  async onModuleDestroy() {
    this.stopped = true
    await this.bot?.stop()
  }

  /**
   * Доставить код: сразу в чат, если номер уже подтверждён в боте,
   * иначе — вернуть ссылку на бота (код придёт после «Поделиться номером»).
   */
  async deliver(phone: string, code: string, lang: BotLang): Promise<Delivery> {
    const bot = this.bot
    if (!bot) throw new Error('Telegram bot is not configured')

    const contact = await this.prisma.telegramContact.findUnique({ where: { phone } })
    if (contact) {
      try {
        await this.retry(() =>
          bot.api.sendMessage(contact.chatId, botText(lang).code(code), { parse_mode: 'HTML' }),
        )
        return { channel: 'telegram' }
      } catch (error) {
        // Связь с Telegram пропала — номер подтверждён, просто сейчас не доставить
        if (isTransientTelegramError(error)) {
          this.logger.error(`Telegram unreachable, code for ${phone} not sent: ${describe(error)}`)
          throw new ServiceUnavailableException({
            code: 'TELEGRAM_UNAVAILABLE',
            message: 'Telegram is temporarily unreachable, try again in a few minutes',
          })
        }
        // Telegram ответил отказом (ученик заблокировал бота) — пусть подтвердит номер заново
        this.logger.warn(`Cannot message ${phone}: ${describe(error)}`)
        await this.prisma.telegramContact.delete({ where: { phone } }).catch(() => undefined)
      }
    }

    this.pruneLinks()
    const start = randomBytes(12).toString('base64url')
    this.links.set(start, { phone, lang, expiresAt: Date.now() + LINK_TTL_MS })
    return { channel: 'telegram-link', link: `https://t.me/${bot.botInfo.username}?start=${start}` }
  }

  /**
   * Сообщение с фото в чат (например, администратору). Подпись к альбому — максимум 1024 символа,
   * поэтому длинный текст уходит отдельным сообщением перед фото.
   */
  /** Короткое сообщение в чат администратора (например, о сбоях сканера) */
  async notify(chatId: string, html: string) {
    const bot = this.bot
    if (!bot) throw new Error('Telegram bot is not configured')
    await this.retry(() => bot.api.sendMessage(chatId, html, { parse_mode: 'HTML' }))
  }

  async sendReport(chatId: string, html: string, photos: Buffer[]) {
    const bot = this.bot
    if (!bot) throw new Error('Telegram bot is not configured')
    const fitsCaption = photos.length > 0 && html.length <= 1024
    if (!fitsCaption) await bot.api.sendMessage(chatId, html, { parse_mode: 'HTML' })
    if (!photos.length) return
    // Альбом в Telegram — от 2 фото, одно отправляем обычным сообщением
    if (photos.length === 1) {
      await bot.api.sendPhoto(
        chatId,
        new InputFile(photos[0], 'photo-1.jpg'),
        fitsCaption ? { caption: html, parse_mode: 'HTML' } : {},
      )
      return
    }
    const media = photos.map((photo, i) =>
      InputMediaBuilder.photo(
        new InputFile(photo, `photo-${i + 1}.jpg`),
        i === 0 && fitsCaption ? { caption: html, parse_mode: 'HTML' } : {},
      ),
    )
    await bot.api.sendMediaGroup(chatId, media)
  }

  /** /start <параметр> — просим поделиться номером */
  handleStart(ctx: {
    match: string
    chat: { id: number }
    from?: { language_code?: string }
  }): Reply {
    const link = this.links.get(ctx.match)
    const lang = link?.lang ?? langOf(ctx.from?.language_code)
    const text = botText(lang)

    if (!ctx.match) return { text: text.welcome, lang }
    if (!link || Date.now() > link.expiresAt) return { text: text.linkExpired, lang }

    this.pendingChats.set(String(ctx.chat.id), ctx.match)
    return { text: text.shareContact, lang, keyboard: 'contact' }
  }

  /** Ученик нажал «Поделиться номером» — проверяем номер и присылаем код */
  async handleContact(
    chatId: string,
    fromId: number,
    contact: { phone_number: string; user_id?: number },
    languageCode?: string,
  ): Promise<Reply> {
    const start = this.pendingChats.get(chatId)
    const link = start ? this.links.get(start) : undefined
    const lang = link?.lang ?? langOf(languageCode)
    const text = botText(lang)

    // Можно переслать чужой контакт — принимаем только свой
    if (contact.user_id !== fromId) return { text: text.notYours, lang, keyboard: 'contact' }

    const phone = '+' + contact.phone_number.replace(/\D/g, '')
    if (link && link.phone !== phone) {
      return { text: text.mismatch(phone, link.phone), lang, keyboard: 'remove' }
    }

    await this.prisma.telegramContact.upsert({
      where: { phone },
      create: { phone, chatId },
      update: { chatId },
    })
    if (start) this.links.delete(start)
    this.pendingChats.delete(chatId)

    const entry = this.otp.get(phone)
    if (!entry) return { text: text.verifiedNoCode, lang, keyboard: 'remove' }
    this.logger.log(`Code delivered via bot to ${phone}`)
    return { text: text.code(entry.code), lang, keyboard: 'remove' }
  }

  private async send(ctx: Context, reply: Reply) {
    const reply_markup =
      reply.keyboard === 'contact'
        ? new Keyboard().requestContact(botText(reply.lang).shareButton).resized().oneTime()
        : reply.keyboard === 'remove'
          ? { remove_keyboard: true as const }
          : undefined
    await this.retry(() => ctx.reply(reply.text, { parse_mode: 'HTML', reply_markup }))
  }

  /** Связь с Telegram идёт через прокси и иногда моргает: пробуем ещё 3 раза за ~10 секунд */
  private retry<T>(fn: () => Promise<T>) {
    return withRetry(fn, {
      delays: TELEGRAM_RETRY_DELAYS_MS,
      retryable: isTransientTelegramError,
      onRetry: (error, n, delay) =>
        this.logger.warn(
          `Telegram attempt ${n} failed (${describe(error)}), retrying in ${delay}ms`,
        ),
    })
  }

  /** Long polling: работает без публичного адреса. При рестарте в watch-режиме старый процесс
   *  может ещё держать соединение (ошибка 409) — пробуем снова через 5 секунд. */
  private async poll(bot: Bot) {
    while (!this.stopped) {
      try {
        // Через прокси (Vercel) держим запрос getUpdates короче, чтобы прокси его не обрывал
        const timeout = this.config.get<string>('TELEGRAM_API_ROOT') ? 10 : 30
        await bot.start({ drop_pending_updates: true, timeout })
        return
      } catch (error) {
        if (this.stopped) return
        this.logger.warn(`Bot polling stopped: ${(error as Error).message}. Retrying in 5s`)
        await new Promise((r) => setTimeout(r, 5000))
      }
    }
  }

  private pruneLinks() {
    const now = Date.now()
    for (const [key, link] of this.links) if (now > link.expiresAt) this.links.delete(key)
  }
}

const TELEGRAM_RETRY_DELAYS_MS = [1_000, 3_000, 6_000]

/** Нет связи (HttpError) или Telegram перегружен/сбоит — стоит повторить; отказ (403, 400) — нет */
export function isTransientTelegramError(error: unknown) {
  if (error instanceof HttpError) return true
  return error instanceof GrammyError && (error.error_code === 429 || error.error_code >= 500)
}

const describe = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** Язык Telegram-клиента → язык бота (ky — кыргызский) */
function langOf(code?: string): BotLang {
  if (code?.startsWith('ky')) return 'kg'
  if (code?.startsWith('uz')) return 'uz'
  if (code?.startsWith('en')) return 'en'
  return 'ru'
}
