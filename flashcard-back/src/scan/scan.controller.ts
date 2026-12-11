import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { Throttle } from '@nestjs/throttler'
import { ApiBearerAuth, ApiConsumes, ApiTags } from '@nestjs/swagger'
import { JwtGuard } from '../auth/guards/jwt.guard'
import { CurrentUser, type AuthUser } from '../common/current-user.decorator'
import { ScanService } from './scan.service'
import { ScanDto } from './scan.dto'
import { ScanLimitsService } from './scan-limits.service'

const MAX_IMAGE_BYTES = 15 * 1024 * 1024

@ApiTags('scan')
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller('scan')
export class ScanController {
  constructor(
    private scanService: ScanService,
    private limits: ScanLimitsService,
  ) {}

  /** Сколько сканов осталось — показываем на экране сканера */
  @Get('quota')
  quota(@CurrentUser() user: AuthUser) {
    return this.limits.quota(user.id)
  }

  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post()
  @ApiConsumes('multipart/form-data')
  @UseInterceptors(
    FileInterceptor('image', {
      limits: { fileSize: MAX_IMAGE_BYTES },
      fileFilter: (_req, file, cb) =>
        file.mimetype.startsWith('image/')
          ? cb(null, true)
          : cb(
              new BadRequestException({ code: 'BAD_IMAGE', message: 'Only images are allowed' }),
              false,
            ),
    }),
  )
  scan(
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File | undefined,
    @Body() dto: ScanDto,
  ) {
    if (!file) throw new BadRequestException('Image is required (field "image")')
    return this.scanService.scan(user.id, file, dto)
  }
}
