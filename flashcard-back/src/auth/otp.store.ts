import { Injectable } from '@nestjs/common'
import type { OtpPurpose } from './dto/auth.dto'

/** Код живёт 10 минут: ученику нужно время, чтобы открыть бота и поделиться номером */
export const OTP_TTL_MS = 10 * 60 * 1000

export interface OtpEntry {
  code: string
  purpose: OtpPurpose
  expiresAt: number
  sentAt: number
  attempts: number
  /** request_id Telegram Gateway — для их статистики */
  requestId?: string
}

/**
 * Выданные коды по номеру телефона. Общий для AuthService (выдаёт и проверяет)
 * и Telegram-бота (доставляет код, когда ученик подтвердил номер).
 * TODO: при нескольких инстансах сервера перенести в Redis
 */
@Injectable()
export class OtpStore {
  private entries = new Map<string, OtpEntry>()

  /** Действующий код или undefined (просроченный сразу удаляется) */
  get(phone: string) {
    const entry = this.entries.get(phone)
    if (entry && Date.now() > entry.expiresAt) {
      this.entries.delete(phone)
      return undefined
    }
    return entry
  }

  set(phone: string, entry: OtpEntry) {
    this.entries.set(phone, entry)
  }

  delete(phone: string) {
    this.entries.delete(phone)
  }
}
