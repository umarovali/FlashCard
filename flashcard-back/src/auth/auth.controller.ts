import { Controller, Get, Post, Body, HttpCode } from '@nestjs/common'
import { Throttle } from '@nestjs/throttler'
import { ApiTags } from '@nestjs/swagger'
import { AuthService } from './auth.service'
import { InvitesService } from '../invites/invites.service'
import { SendOtpDto, VerifyOtpDto, RegisterDto, LoginDto, ResetPasswordDto } from './dto/auth.dto'

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(
    private authService: AuthService,
    private invites: InvitesService,
  ) {}

  /** Настройки экрана входа: нужен ли код приглашения (закрытый тест) */
  @Get('options')
  options() {
    return { inviteRequired: this.invites.required }
  }

  /** Код в Telegram: для регистрации или восстановления пароля */
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Post('send-otp')
  @HttpCode(200)
  sendOtp(@Body() dto: SendOtpDto) {
    return this.authService.sendOtp(dto)
  }

  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('verify-otp')
  @HttpCode(200)
  verifyOtp(@Body() dto: VerifyOtpDto) {
    return this.authService.verifyOtp(dto)
  }

  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.authService.register(dto)
  }

  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @Post('login')
  @HttpCode(200)
  login(@Body() dto: LoginDto) {
    return this.authService.login(dto)
  }

  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @Post('reset-password')
  @HttpCode(200)
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto)
  }
}
