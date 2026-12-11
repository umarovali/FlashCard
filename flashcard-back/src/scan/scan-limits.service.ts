import { ForbiddenException, Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { PrismaService } from '../prisma/prisma.service'
import { startOfToday } from '../common/constants'

/** Лимиты по умолчанию на время закрытого теста; 0 в .env — без лимита */
const DEFAULTS = { daily: 15, total: 100, global: 1000 }

export interface ScanQuota {
  usedToday: number
  dailyLimit: number
  used: number
  totalLimit: number
  /** Сколько сканов ещё можно сделать сегодня с учётом всех лимитов; null — без ограничений */
  remainingToday: number | null
}

/**
 * Лимиты сканов: в день и всего на ученика, плюс общий на всё приложение — потолок расходов на ИИ.
 * Считаем только удачные сканы: если ИИ не нашёл слов, ученик не виноват.
 */
@Injectable()
export class ScanLimitsService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  private limit(key: string, fallback: number) {
    const value = this.config.get<string>(key)
    return value === undefined || value === '' ? fallback : Math.max(0, Number(value) || 0)
  }

  get limits() {
    return {
      daily: this.limit('SCAN_LIMIT_DAILY', DEFAULTS.daily),
      total: this.limit('SCAN_LIMIT_TOTAL', DEFAULTS.total),
      global: this.limit('SCAN_LIMIT_GLOBAL', DEFAULTS.global),
    }
  }

  private async counts(userId: string) {
    const ok = { status: 'ok' }
    const [usedToday, used, globalUsed] = await Promise.all([
      this.prisma.scan.count({ where: { ...ok, userId, createdAt: { gte: startOfToday() } } }),
      this.prisma.scan.count({ where: { ...ok, userId } }),
      this.prisma.scan.count({ where: ok }),
    ])
    return { usedToday, used, globalUsed }
  }

  async quota(userId: string): Promise<ScanQuota> {
    const { daily, total, global } = this.limits
    const { usedToday, used, globalUsed } = await this.counts(userId)
    const left: number[] = []
    if (daily) left.push(daily - usedToday)
    if (total) left.push(total - used)
    if (global) left.push(global - globalUsed)
    return {
      usedToday,
      dailyLimit: daily,
      used,
      totalLimit: total,
      remainingToday: left.length ? Math.max(0, Math.min(...left)) : null,
    }
  }

  /** Перед обращением к ИИ: если лимит исчерпан — понятная ошибка вместо траты денег */
  async assert(userId: string) {
    const { daily, total, global } = this.limits
    const { usedToday, used, globalUsed } = await this.counts(userId)
    if (global && globalUsed >= global) {
      throw new ForbiddenException({ code: 'SCAN_LIMIT_GLOBAL', message: 'Scan budget is used up' })
    }
    if (total && used >= total) {
      throw new ForbiddenException({ code: 'SCAN_LIMIT_TOTAL', message: 'Scan limit reached' })
    }
    if (daily && usedToday >= daily) {
      throw new ForbiddenException({
        code: 'SCAN_LIMIT_DAILY',
        message: 'Daily scan limit reached',
      })
    }
  }
}
