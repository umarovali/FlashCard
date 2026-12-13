import { Module } from '@nestjs/common'
import { AiModule } from '../ai/ai.module'
import { AuthModule } from '../auth/auth.module'
import { WordsController } from './words.controller'
import { WordsService } from './words.service'

@Module({
  imports: [AiModule, AuthModule],
  controllers: [WordsController],
  providers: [WordsService],
})
export class WordsModule {}
