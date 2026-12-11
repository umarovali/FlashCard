import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { JwtGuard } from '../auth/guards/jwt.guard'
import { CurrentUser, type AuthUser } from '../common/current-user.decorator'
import { ProgressService } from './progress.service'
import { CreateReviewDto } from './dto/review.dto'

@ApiTags('progress')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller()
export class ProgressController {
  constructor(private progress: ProgressService) {}

  @Post('reviews')
  review(@CurrentUser() user: AuthUser, @Body() dto: CreateReviewDto) {
    return this.progress.review(user.id, dto)
  }

  @Get('stats')
  stats(@CurrentUser() user: AuthUser) {
    return this.progress.stats(user.id)
  }
}
