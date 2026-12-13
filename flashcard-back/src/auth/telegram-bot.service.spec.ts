import { ConfigService } from '@nestjs/config'
import { GrammyError, HttpError } from 'grammy'
import { TelegramBotService } from './telegram-bot.service'
import { OtpStore, OTP_TTL_MS } from './otp.store'
import type { PrismaService } from '../prisma/prisma.service'

const PHONE = '+996700123456'
const CHAT = 111
const USER_ID = 111

/** Бот без настоящего Telegram: подменяем API и базу */
function setup() {
  const contacts = new Map<string, string>()
  const prisma = {
    telegramContact: {
      findUnique: jest.fn(({ where }: { where: { phone: string } }) => {
        const chatId = contacts.get(where.phone)
        return Promise.resolve(chatId ? { phone: where.phone, chatId } : null)
      }),
      upsert: jest.fn(({ create }: { create: { phone: string; chatId: string } }) => {
        contacts.set(create.phone, create.chatId)
        return Promise.resolve(create)
      }),
      delete: jest.fn(({ where }: { where: { phone: string } }) => {
        contacts.delete(where.phone)
        return Promise.resolve({})
      }),
    },
  }
  const otp = new OtpStore()
  const service = new TelegramBotService(
    { get: () => undefined } as unknown as ConfigService,
    prisma as unknown as PrismaService,
    otp,
  )
  const sendMessage = jest.fn().mockResolvedValue({})
  // Как после bot.init(): известен username, API подменён
  Object.assign(service, {
    bot: { botInfo: { username: 'flashcard_test_bot' }, api: { sendMessage } },
  })

  const issueCode = (code = '4821') =>
    otp.set(PHONE, {
      code,
      purpose: 'register',
      expiresAt: Date.now() + OTP_TTL_MS,
      sentAt: Date.now(),
      attempts: 0,
    })
  return { service, sendMessage, contacts, issueCode }
}

const startParam = (link: string) => new URL(link).searchParams.get('start')!

describe('TelegramBotService', () => {
  it('first time: link → share own contact → code arrives, number remembered', async () => {
    const { service, contacts, issueCode } = setup()
    issueCode()
    const delivery = await service.deliver(PHONE, '4821', 'ru')
    expect(delivery.channel).toBe('telegram-link')
    const link = (delivery as { link: string }).link
    expect(link).toMatch(/^https:\/\/t\.me\/flashcard_test_bot\?start=/)

    const start = service.handleStart({ match: startParam(link), chat: { id: CHAT } })
    expect(start.keyboard).toBe('contact')

    const reply = await service.handleContact(String(CHAT), USER_ID, {
      phone_number: '996700123456',
      user_id: USER_ID,
    })
    expect(reply.text).toContain('4821')
    expect(contacts.get(PHONE)).toBe(String(CHAT))
  })

  it('next time the code goes straight to the chat', async () => {
    const { service, sendMessage, contacts } = setup()
    contacts.set(PHONE, String(CHAT))
    const delivery = await service.deliver(PHONE, '7777', 'kg')
    expect(delivery).toEqual({ channel: 'telegram' })
    expect(sendMessage).toHaveBeenCalledWith(
      String(CHAT),
      expect.stringContaining('7777'),
      expect.anything(),
    )
  })

  it('a short network blip is retried and the code still arrives', async () => {
    jest.useFakeTimers()
    try {
      const { service, sendMessage, contacts } = setup()
      contacts.set(PHONE, String(CHAT))
      sendMessage.mockRejectedValueOnce(new HttpError('Network request failed', new Error('reset')))
      const delivery = service.deliver(PHONE, '7777', 'ru')
      await jest.advanceTimersByTimeAsync(1_000)
      await expect(delivery).resolves.toEqual({ channel: 'telegram' })
      expect(sendMessage).toHaveBeenCalledTimes(2)
    } finally {
      jest.useRealTimers()
    }
  })

  it('Telegram unreachable: clear error, the confirmed number is kept', async () => {
    jest.useFakeTimers()
    try {
      const { service, sendMessage, contacts } = setup()
      contacts.set(PHONE, String(CHAT))
      sendMessage.mockRejectedValue(new HttpError('Network request failed', new Error('reset')))
      const delivery = service.deliver(PHONE, '7777', 'ru')
      const assertion = expect(delivery).rejects.toMatchObject({
        response: { code: 'TELEGRAM_UNAVAILABLE' },
      })
      await jest.advanceTimersByTimeAsync(10_000)
      await assertion
      expect(sendMessage).toHaveBeenCalledTimes(4)
      expect(contacts.get(PHONE)).toBe(String(CHAT))
    } finally {
      jest.useRealTimers()
    }
  })

  it('student blocked the bot: number is forgotten, a fresh link is given', async () => {
    const { service, sendMessage, contacts } = setup()
    contacts.set(PHONE, String(CHAT))
    const blocked = new GrammyError(
      'Forbidden',
      { ok: false, error_code: 403, description: 'Forbidden: bot was blocked by the user' },
      'sendMessage',
      {},
    )
    sendMessage.mockRejectedValue(blocked)
    const delivery = await service.deliver(PHONE, '7777', 'ru')
    expect(delivery.channel).toBe('telegram-link')
    expect(sendMessage).toHaveBeenCalledTimes(1)
    expect(contacts.has(PHONE)).toBe(false)
  })

  it("someone else's forwarded contact is rejected", async () => {
    const { service, contacts, issueCode } = setup()
    issueCode()
    const { link } = (await service.deliver(PHONE, '4821', 'ru')) as { link: string }
    service.handleStart({ match: startParam(link), chat: { id: CHAT } })

    const reply = await service.handleContact(String(CHAT), USER_ID, {
      phone_number: '996700123456',
      user_id: 999,
    })
    expect(reply.text).not.toContain('4821')
    expect(contacts.size).toBe(0)
  })

  it('Telegram number different from the one in the app — no code', async () => {
    const { service, contacts, issueCode } = setup()
    issueCode()
    const { link } = (await service.deliver(PHONE, '4821', 'ru')) as { link: string }
    service.handleStart({ match: startParam(link), chat: { id: CHAT } })

    const reply = await service.handleContact(String(CHAT), USER_ID, {
      phone_number: '+996555000000',
      user_id: USER_ID,
    })
    expect(reply.text).not.toContain('4821')
    expect(reply.text).toContain('+996555000000')
    expect(contacts.size).toBe(0)
  })

  it('English UI: the code message and the button are in English', async () => {
    const { service, sendMessage, contacts, issueCode } = setup()
    contacts.set(PHONE, String(CHAT))
    await service.deliver(PHONE, '5150', 'en')
    expect(sendMessage).toHaveBeenCalledWith(
      String(CHAT),
      expect.stringContaining('Your FlashCard code: <code>5150</code>'),
      expect.anything(),
    )

    // Новый ученик: язык ссылки (из приложения) важнее языка Telegram
    contacts.clear()
    issueCode('5151')
    const delivery = await service.deliver(PHONE, '5151', 'en')
    const link = (delivery as { link: string }).link
    const start = service.handleStart({
      match: startParam(link),
      chat: { id: CHAT },
      from: { language_code: 'ru' },
    })
    expect(start).toMatchObject({ lang: 'en', keyboard: 'contact' })
    expect(start.text).toContain('confirm your phone number')
  })

  it('without a link the bot answers in the Telegram language, English included', () => {
    const { service } = setup()
    const reply = (code?: string) =>
      service.handleStart({ match: '', chat: { id: CHAT }, from: { language_code: code } })
    expect(reply('en-US').lang).toBe('en')
    expect(reply('ky').lang).toBe('kg')
    expect(reply('de').lang).toBe('ru')
    expect(reply(undefined).lang).toBe('ru')
  })

  it('unknown or expired start link is refused', () => {
    const { service } = setup()
    const reply = service.handleStart({ match: 'no-such-link', chat: { id: CHAT } })
    expect(reply.keyboard).toBeUndefined()
  })
})
