import { Injectable, Logger } from '@nestjs/common'
import type { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'
import type { EventDto } from './events.dto'

/** Больше — не храним свойства события: аналитике хватает коротких значений */
const MAX_PROPS_CHARS = 2000
/** Время с телефона принимаем, только если оно правдоподобное */
const MAX_CLOCK_SKEW_MS = 24 * 3600_000

/** «Тетрадь» действий учеников — из неё аналитика функций, устройств и активности */
@Injectable()
export class EventsService {
  private readonly logger = new Logger(EventsService.name)

  constructor(private prisma: PrismaService) {}

  async ingest(userId: string, events: EventDto[]) {
    const now = Date.now()
    const data = events.map((e) => {
      const at = e.at ? Date.parse(e.at) : NaN
      const createdAt = at && Math.abs(now - at) < MAX_CLOCK_SKEW_MS ? new Date(at) : new Date(now)
      return { userId, name: e.name, props: this.props(e.props), createdAt }
    })
    if (data.length) await this.prisma.event.createMany({ data })
  }

  /** Событие с сервера (например, правка карточки). Ошибка записи не ломает основное действие */
  record(userId: string, name: string, props?: Record<string, unknown>) {
    this.prisma.event
      .create({ data: { userId, name, props: this.props(props) } })
      .catch((error: unknown) => this.logger.warn(`Event not saved: ${(error as Error).message}`))
  }

  private props(props?: Record<string, unknown>) {
    if (!props || JSON.stringify(props).length > MAX_PROPS_CHARS) return undefined
    return props as Prisma.InputJsonObject
  }
}
