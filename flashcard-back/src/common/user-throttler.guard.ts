import { Injectable } from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { ThrottlerGuard, ThrottlerStorage, type ThrottlerModuleOptions } from '@nestjs/throttler'
import { InjectThrottlerOptions, InjectThrottlerStorage } from '@nestjs/throttler'
import { Reflector } from '@nestjs/core'
import type { Request } from 'express'

/**
 * Лимит запросов на ученика, а не на IP: весь класс на школьном Wi-Fi выходит
 * в интернет с одного адреса и иначе делил бы один лимит на всех.
 * Без токена (вход, регистрация) — по IP, как раньше.
 * Глобальный guard срабатывает раньше JwtGuard, поэтому токен проверяем здесь сами.
 */
@Injectable()
export class UserThrottlerGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storage: ThrottlerStorage,
    reflector: Reflector,
    private jwt: JwtService,
  ) {
    super(options, storage, reflector)
  }

  protected getTracker(req: Request): Promise<string> {
    const header = req.headers.authorization
    if (header?.startsWith('Bearer ')) {
      try {
        const { sub } = this.jwt.verify<{ sub?: string }>(header.slice(7))
        if (sub) return Promise.resolve(`user:${sub}`)
      } catch {
        // просроченный или чужой токен — считаем по IP
      }
    }
    return Promise.resolve(`ip:${req.ip}`)
  }
}
