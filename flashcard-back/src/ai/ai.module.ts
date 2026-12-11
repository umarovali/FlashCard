import { Module } from '@nestjs/common'
import { AiService } from './ai.service'

/** Клиент Claude: распознавание страниц (сканер) и проверка ответов диктанта */
@Module({
  providers: [AiService],
  exports: [AiService],
})
export class AiModule {}
