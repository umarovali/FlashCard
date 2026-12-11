import { Global, Module } from '@nestjs/common'
import { EventsController } from './events.controller'
import { EventsService } from './events.service'

/** Глобальный: записать событие с сервера может любой модуль */
@Global()
@Module({
  controllers: [EventsController],
  providers: [EventsService],
  exports: [EventsService],
})
export class EventsModule {}
