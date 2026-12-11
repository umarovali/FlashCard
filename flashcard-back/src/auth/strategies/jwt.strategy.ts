import { Injectable, UnauthorizedException } from '@nestjs/common'
import { PassportStrategy } from '@nestjs/passport'
import { ExtractJwt, Strategy } from 'passport-jwt'
import { ConfigService } from '@nestjs/config'
import type { AccessPayload } from '../auth.service'
import type { AuthUser } from '../../common/current-user.decorator'

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(configService: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_SECRET'),
    })
  }

  validate(payload: AccessPayload): AuthUser {
    // Токен регистрации подписан тем же ключом — не пускаем его как access
    if (payload.type !== 'access') throw new UnauthorizedException()
    return { id: payload.sub, phone: payload.phone }
  }
}
