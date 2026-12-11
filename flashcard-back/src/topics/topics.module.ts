import { Module } from '@nestjs/common'
import { AiModule } from '../ai/ai.module'
import { TopicsController } from './topics.controller'
import { TopicsService } from './topics.service'

@Module({
  imports: [AiModule],
  controllers: [TopicsController],
  providers: [TopicsService],
  exports: [TopicsService],
})
export class TopicsModule {}
