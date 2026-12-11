import { Module } from '@nestjs/common'
import { JwtModule } from '@nestjs/jwt'
import { ConfigModule, ConfigService } from '@nestjs/config'
import { PassportModule } from '@nestjs/passport'
import { AuthService } from './auth.service'
import { AuthController } from './auth.controller'
import { UsersModule } from '../users/users.module'
import { JwtStrategy } from './strategies/jwt.strategy'
import { TelegramGatewayService } from './telegram-gateway.service'
import { TelegramBotService } from './telegram-bot.service'
import { OtpStore } from './otp.store'
import { InvitesModule } from '../invites/invites.module'

@Module({
  imports: [
    UsersModule,
    InvitesModule,
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get('JWT_SECRET'),
        signOptions: { expiresIn: '7d' },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy, OtpStore, TelegramBotService, TelegramGatewayService],
  // JwtModule — для лимита запросов по ученику (UserThrottlerGuard)
  exports: [AuthService, TelegramBotService, JwtModule],
})
export class AuthModule {}
