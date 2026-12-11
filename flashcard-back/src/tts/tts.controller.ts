import { Controller, Get, Query, Res, StreamableFile, UseGuards } from '@nestjs/common'
import { ApiBearerAuth, ApiProduces, ApiTags } from '@nestjs/swagger'
import type { Response } from 'express'
import { JwtGuard } from '../auth/guards/jwt.guard'
import { TtsService } from './tts.service'
import { TtsDto } from './tts.dto'

@ApiTags('tts')
@ApiBearerAuth()
// Только для своих: иначе любой мог бы озвучивать что угодно за наш счёт
@UseGuards(JwtGuard)
@Controller('tts')
export class TtsController {
  constructor(private tts: TtsService) {}

  /** MP3 с произношением слова; 502 TTS_FAILED — Google не ответил, фронт скажет голосом телефона */
  @Get()
  @ApiProduces('audio/mpeg')
  async speak(@Query() dto: TtsDto, @Res({ passthrough: true }) res: Response) {
    const audio = await this.tts.audio(dto.text, dto.accent)
    // Запись для слова не меняется — браузер может хранить её сколько угодно
    res.set({
      'Content-Type': 'audio/mpeg',
      'Cache-Control': 'private, max-age=31536000, immutable',
    })
    return new StreamableFile(audio)
  }
}
