import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common'
import { Throttle } from '@nestjs/throttler'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { JwtGuard } from '../auth/guards/jwt.guard'
import { CurrentUser, type AuthUser } from '../common/current-user.decorator'
import { EventsService } from './events.service'
import { TrackDto } from './events.dto'

@ApiTags('events')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('events')
export class EventsController {
  constructor(private events: EventsService) {}

  /** Пачка событий с телефона (до 50 за раз) */
  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  @Post()
  @HttpCode(204)
  async track(@CurrentUser() user: AuthUser, @Body() dto: TrackDto) {
    await this.events.ingest(user.id, dto.events)
  }
}
