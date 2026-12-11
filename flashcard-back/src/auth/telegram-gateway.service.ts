import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'

const API = 'https://gatewayapi.telegram.org'

interface RequestStatus {
  request_id: string
  request_cost: number
  remaining_balance?: number
}

type GatewayResponse = { ok: true; result: RequestStatus } | { ok: false; error: string }

/**
 * Коды подтверждения через Telegram Gateway (https://core.telegram.org/gateway).
 * $0.01 за доставленный код; если код не доставлен за ttl, деньги возвращаются.
 * Код генерируем сами и сами же проверяем — Telegram только доставляет.
 */
@Injectable()
export class TelegramGatewayService {
  private readonly logger = new Logger(TelegramGatewayService.name)

  constructor(private config: ConfigService) {}

  private get token() {
    return this.config.get<string>('TELEGRAM_GATEWAY_TOKEN')
  }

  /** Без токена коды не отправляются (в разработке код показывается на экране) */
  get enabled() {
    return Boolean(this.token)
  }

  /** Отправляет код и возвращает request_id для статистики */
  async sendCode(phone: string, code: string, ttlSeconds: number) {
    const body = await this.call('sendVerificationMessage', {
      phone_number: phone,
      code,
      ttl: ttlSeconds,
      // Необязательно: код придёт от имени вашего подтверждённого Telegram-канала
      sender_username: this.config.get<string>('TELEGRAM_GATEWAY_SENDER') || undefined,
    })

    if (!body?.ok) {
      // Telegram не документирует коды ошибок (нет Telegram на номере, пустой баланс и т.д.)
      this.logger.warn(`Telegram Gateway: ${body?.error ?? 'no response'} for ${phone}`)
      throw new ServiceUnavailableException({
        code: 'OTP_SEND_FAILED',
        message: 'Could not send the code to Telegram',
      })
    }

    const { request_id, request_cost, remaining_balance } = body.result
    this.logger.log(
      `Code sent to Telegram ${phone}: $${request_cost}, balance $${remaining_balance ?? '?'}`,
    )
    return request_id
  }

  /** Сообщает Telegram введённый код — нужно только для их статистики конверсии */
  reportCode(requestId: string, code: string) {
    void this.call('checkVerificationStatus', { request_id: requestId, code })
  }

  private async call(method: string, params: Record<string, unknown>) {
    try {
      const res = await fetch(`${API}/${method}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
        signal: AbortSignal.timeout(10_000),
      })
      return (await res.json()) as GatewayResponse
    } catch (error) {
      this.logger.error(`Telegram Gateway ${method} failed: ${(error as Error).message}`)
      return null
    }
  }
}
