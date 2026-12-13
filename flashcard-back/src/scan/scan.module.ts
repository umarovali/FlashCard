import { Module } from '@nestjs/common'
import { AiModule } from '../ai/ai.module'
import { AuthModule } from '../auth/auth.module'
import { TopicsModule } from '../topics/topics.module'
import { ScanController } from './scan.controller'
import { ScanService } from './scan.service'
import { ScanLimitsService } from './scan-limits.service'
import { ScanAlertsService } from './scan-alerts.service'

@Module({
  // AuthModule — Telegram-бот для уведомлений администратору о сбоях
  imports: [AiModule, AuthModule, TopicsModule],
  controllers: [ScanController],
  providers: [ScanService, ScanLimitsService, ScanAlertsService],
  exports: [ScanLimitsService],
})
export class ScanModule {}
