import { ForbiddenException, Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { randomInt } from 'node:crypto'
import { PrismaService } from '../prisma/prisma.service'
import { ChannelService } from './channel.service'

/** Без похожих символов (0/O, 1/I/L), чтобы код легко продиктовать и набрать */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export const normalizeInvite = (code: string) => code.trim().toUpperCase().replace(/\s+/g, '')

/**
 * Коды приглашения для закрытого теста. Пока INVITE_REQUIRED не равен false,
 * зарегистрироваться можно только по коду; каждый код — на maxUses регистраций.
 */
@Injectable()
export class InvitesService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
    private channel: ChannelService,
  ) {}

  get required() {
    return this.config.get<string>('INVITE_REQUIRED') !== 'false'
  }

  /** Проверка без списания — перед отправкой кода в Telegram */
  async check(code: string | undefined) {
    if (!this.required) return
    const invite = code
      ? await this.prisma.inviteCode.findUnique({ where: { code: normalizeInvite(code) } })
      : null
    if (!invite) {
      throw new ForbiddenException({ code: 'INVITE_INVALID', message: 'Invite code is invalid' })
    }
    if (invite.usedCount >= invite.maxUses) {
      throw new ForbiddenException({ code: 'INVITE_USED', message: 'Invite code is already used' })
    }
  }

  /**
   * Списать одно использование. Условие в самом UPDATE — два ученика с одним кодом
   * одновременно не пройдут оба. Вернёт код для записи в пользователя (или undefined)
   */
  async consume(code: string | undefined) {
    if (!this.required) return undefined
    await this.check(code)
    const normalized = normalizeInvite(code!)
    const updated = await this.prisma.$executeRaw`
      UPDATE "InviteCode" SET "usedCount" = "usedCount" + 1
      WHERE code = ${normalized} AND "usedCount" < "maxUses"`
    if (updated === 0) {
      throw new ForbiddenException({ code: 'INVITE_USED', message: 'Invite code is already used' })
    }
    // Зачеркнуть код в посте канала — не ждём, регистрация от Telegram не зависит
    void this.channel.refresh(normalized)
    return normalized
  }

  /** Вернуть использование, если аккаунт так и не создался */
  async release(code: string) {
    await this.prisma.inviteCode.updateMany({
      where: { code, usedCount: { gt: 0 } },
      data: { usedCount: { decrement: 1 } },
    })
    void this.channel.refresh(code)
  }

  /** Новые коды вида FC-7K2M */
  async create(count: number, note?: string, maxUses = 1) {
    const codes: string[] = []
    while (codes.length < count) {
      const code = `FC-${Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')}`
      const created = await this.prisma.inviteCode
        .create({ data: { code, note, maxUses } })
        .catch(() => null) // совпал с существующим — генерируем другой
      if (created) codes.push(created.code)
    }
    return codes
  }

  list() {
    return this.prisma.inviteCode.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        users: { select: { id: true, firstName: true, lastName: true, createdAt: true } },
      },
    })
  }
}
