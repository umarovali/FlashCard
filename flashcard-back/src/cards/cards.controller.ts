import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from '@nestjs/common'
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger'
import { JwtGuard } from '../auth/guards/jwt.guard'
import { CurrentUser, type AuthUser } from '../common/current-user.decorator'
import { CardsService } from './cards.service'
import { CardsQueryDto, UpdateCardDto } from './dto/card.dto'

@ApiTags('cards')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('cards')
export class CardsController {
  constructor(private cards: CardsService) {}

  @Get()
  findAll(@CurrentUser() user: AuthUser, @Query() query: CardsQueryDto) {
    return this.cards.findAll(user.id, query)
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCardDto,
  ) {
    return this.cards.update(user.id, id, dto)
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.cards.remove(user.id, id)
  }
}
