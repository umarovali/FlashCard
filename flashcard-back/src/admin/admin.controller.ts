import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { JwtGuard } from '../auth/guards/jwt.guard'
import { CurrentUser, type AuthUser } from '../common/current-user.decorator'
import { UsersService } from '../users/users.service'
import { InvitesService } from '../invites/invites.service'
import { ChannelService } from '../invites/channel.service'
import { AdminGuard } from './admin.guard'
import { AnalyticsService } from './analytics.service'
import { CreateInvitesDto, RangeDto, UsersQueryDto } from './admin.dto'

/** Панель аналитики (flashcard-admin): только для номеров из ADMIN_PHONES */
@ApiTags('admin')
@ApiBearerAuth()
@UseGuards(JwtGuard, AdminGuard)
@Controller('admin')
export class AdminController {
  constructor(
    private analytics: AnalyticsService,
    private users: UsersService,
    private invites: InvitesService,
    private channel: ChannelService,
  ) {}

  /** Проверка доступа при входе в панель */
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.users.findById(user.id)
  }

  @Get('overview')
  overview(@Query() q: RangeDto) {
    return this.analytics.overview(q)
  }

  @Get('retention')
  retention() {
    return this.analytics.retention()
  }

  @Get('funnel')
  funnel(@Query() q: RangeDto) {
    return this.analytics.funnel(q)
  }

  @Get('features')
  features(@Query() q: RangeDto) {
    return this.analytics.features(q)
  }

  @Get('learning')
  learning(@Query() q: RangeDto) {
    return this.analytics.learning(q)
  }

  @Get('audience')
  audience() {
    return this.analytics.audience()
  }

  @Get('ai')
  ai(@Query() q: RangeDto) {
    return this.analytics.ai(q)
  }

  @Get('users')
  usersList(@Query() q: UsersQueryDto) {
    return this.analytics.users(q.search)
  }

  @Get('users/:id')
  async user(@Param('id') id: string) {
    const user = await this.analytics.user(id)
    if (!user) throw new NotFoundException('User not found')
    return user
  }

  @Get('invites')
  invitesList() {
    return this.invites.list()
  }

  @Post('invites')
  async createInvites(@Body() dto: CreateInvitesDto) {
    const codes = await this.invites.create(dto.count, dto.note, dto.maxUses)
    if (!dto.publish) return { codes }
    // Коды уже созданы: если Telegram не ответил, вернём их и причину — админ опубликует вручную
    if (!this.channel.enabled) return { codes, published: false, publishError: 'TELEGRAM_CHANNEL не настроен на сервере' }
    try {
      await this.channel.publish(codes)
      return { codes, published: true }
    } catch (error) {
      return { codes, published: false, publishError: (error as Error).message }
    }
  }
}
