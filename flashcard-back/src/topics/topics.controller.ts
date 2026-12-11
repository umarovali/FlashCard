import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { JwtGuard } from '../auth/guards/jwt.guard'
import { CurrentUser, type AuthUser } from '../common/current-user.decorator'
import { TopicsService } from './topics.service'
import { CreateTopicDto, TopicCardsDto, UpdateTopicDto } from './dto/topic.dto'

@ApiTags('topics')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('topics')
export class TopicsController {
  constructor(private topics: TopicsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.topics.list(user.id)
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTopicDto) {
    return this.topics.create(user.id, dto)
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.topics.findOne(user.id, id)
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTopicDto,
  ) {
    return this.topics.update(user.id, id, dto)
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.topics.remove(user.id, id)
  }

  /** Добавить слова в тему (отмеченные в списке) */
  @Post(':id/cards')
  addCards(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TopicCardsDto,
  ) {
    return this.topics.addCards(user.id, id, dto.cardIds)
  }

  @Delete(':id/cards/:cardId')
  removeCard(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('cardId', ParseUUIDPipe) cardId: string,
  ) {
    return this.topics.removeCard(user.id, id, cardId)
  }
}
