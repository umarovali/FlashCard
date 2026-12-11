import { Module } from '@nestjs/common'
import { AiModule } from '../ai/ai.module'
import { TopicsModule } from '../topics/topics.module'
import { ScanController } from './scan.controller'
import { ScanService } from './scan.service'
import { ScanLimitsService } from './scan-limits.service'

@Module({
  imports: [AiModule, TopicsModule],
  controllers: [ScanController],
  providers: [ScanService, ScanLimitsService],
  exports: [ScanLimitsService],
})
export class ScanModule {}
