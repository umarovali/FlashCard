import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { IsIn } from 'class-validator'
import { JwtGuard } from '../auth/guards/jwt.guard'
import { CurrentUser, type AuthUser } from '../common/current-user.decorator'
import { TRANSLATION_LANGS, type TranslationLang } from '../common/constants'
import { WordsService } from './words.service'

export class WordDetailsQueryDto {
  @IsIn(TRANSLATION_LANGS)
  lang!: TranslationLang
}

@ApiTags('words')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('words')
export class WordsController {
  constructor(private words: WordsService) {}

  /** Словарная статья для слова с карточки ученика: значения, примеры, формы */
  @Get(':cardId')
  details(
    @CurrentUser() user: AuthUser,
    @Param('cardId', ParseUUIDPipe) cardId: string,
    @Query() query: WordDetailsQueryDto,
  ) {
    return this.words.details(user.id, cardId, query.lang)
  }
}
