import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common'
import { Throttle } from '@nestjs/throttler'
import { ApiBearerAuth, ApiQuery, ApiTags } from '@nestjs/swagger'
import { JwtGuard } from '../auth/guards/jwt.guard'
import { CurrentUser, type AuthUser } from '../common/current-user.decorator'
import { QuizService } from './quiz.service'
import { CreateQuizResultDto, QuizCardsQueryDto } from './dto/quiz.dto'

@ApiTags('quiz')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('quiz')
export class QuizController {
  constructor(private quiz: QuizService) {}

  @Get('units')
  units(@CurrentUser() user: AuthUser) {
    return this.quiz.units(user.id)
  }

  @Get('pool')
  pool(@CurrentUser() user: AuthUser, @Query() query: QuizCardsQueryDto) {
    return this.quiz.pool(user.id, query)
  }

  @Get('cards')
  cards(@CurrentUser() user: AuthUser, @Query() query: QuizCardsQueryDto) {
    return this.quiz.cards(user.id, query)
  }

  // Диктант проверяет модель — ограничиваем, как сканер
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('results')
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateQuizResultDto) {
    return this.quiz.create(user.id, dto)
  }

  @Get('results')
  @ApiQuery({ name: 'limit', required: false, type: Number })
  list(
    @CurrentUser() user: AuthUser,
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    return this.quiz.list(user.id, Math.min(limit ?? 20, 100))
  }

  @Get('results/:id')
  findOne(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.quiz.findOne(user.id, id)
  }

  /** «Я ответил правильно» — засчитать слово с номером index */
  @Patch('results/:id/items/:index/accept')
  accept(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('index', ParseIntPipe) index: number,
  ) {
    return this.quiz.accept(user.id, id, index)
  }
}
