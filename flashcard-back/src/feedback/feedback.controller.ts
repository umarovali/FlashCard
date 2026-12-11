import {
  BadRequestException,
  Body,
  Controller,
  Headers,
  Post,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common'
import { FilesInterceptor } from '@nestjs/platform-express'
import { Throttle } from '@nestjs/throttler'
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger'
import { JwtGuard } from '../auth/guards/jwt.guard'
import { CurrentUser, type AuthUser } from '../common/current-user.decorator'
import { FeedbackService } from './feedback.service'
import { FeedbackDto } from './dto/feedback.dto'

const MAX_PHOTOS = 5
const MAX_PHOTO_BYTES = 10 * 1024 * 1024

@ApiTags('feedback')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('feedback')
export class FeedbackController {
  constructor(private feedback: FeedbackService) {}

  /** Текст + до 5 фото (поле images). Не больше 5 сообщений за 10 минут */
  @Throttle({ default: { ttl: 600_000, limit: 5 } })
  @Post()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FilesInterceptor('images', MAX_PHOTOS, {
      limits: { fileSize: MAX_PHOTO_BYTES },
      fileFilter: (_req, file, cb) =>
        file.mimetype.startsWith('image/')
          ? cb(null, true)
          : cb(
              new BadRequestException({ code: 'BAD_IMAGE', message: 'Only images are allowed' }),
              false,
            ),
    }),
  )
  send(
    @CurrentUser() user: AuthUser,
    @Body() dto: FeedbackDto,
    @UploadedFiles() files: Express.Multer.File[] = [],
    @Headers('user-agent') userAgent?: string,
  ) {
    return this.feedback.send(user.id, dto, files, userAgent)
  }
}
