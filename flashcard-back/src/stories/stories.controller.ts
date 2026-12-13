import { Body, Controller, Get, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { JwtGuard } from '../auth/guards/jwt.guard'
import { CurrentUser, type AuthUser } from '../common/current-user.decorator'
import { StoriesService } from './stories.service'
import { StoryEventDto } from './stories.dto'

@ApiTags('stories')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('stories')
export class StoriesController {
  constructor(private stories: StoriesService) {}

  /** Истории для главной */
  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.stories.forUser(user.id)
  }

  /** open — открыл, complete — досмотрел, click — нажал кнопку */
  @Post(':id/view')
  view(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: StoryEventDto,
  ) {
    return this.stories.mark(user.id, id, dto.event)
  }
}
