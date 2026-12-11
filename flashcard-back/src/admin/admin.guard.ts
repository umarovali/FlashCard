import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import type { AuthUser } from '../common/current-user.decorator'

/** Номера админов из ADMIN_PHONES (через запятую) */
export function adminPhones(config: ConfigService) {
  return (config.get<string>('ADMIN_PHONES') ?? '')
    .split(',')
    .map((p) => p.replace(/[^\d+]/g, ''))
    .filter(Boolean)
}

/** Пускает только админов. Ставится после JwtGuard: пользователь уже известен */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private config: ConfigService) {}

  canActivate(ctx: ExecutionContext) {
    const user = ctx.switchToHttp().getRequest<{ user?: AuthUser }>().user
    if (user && adminPhones(this.config).includes(user.phone)) return true
    throw new ForbiddenException({ code: 'NOT_ADMIN', message: 'Admins only' })
  }
}
