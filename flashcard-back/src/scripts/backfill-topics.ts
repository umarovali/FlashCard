/**
 * Разметка по темам карточек, созданных до появления тем (у них нет ни одной темы).
 * Новые слова получают тему при сканировании, поэтому скрипт нужен один раз после обновления.
 *
 *   npm run build && npm run topics:backfill
 *
 * Поднимаем только базу и темы — без Telegram-бота, чтобы не мешать работающему серверу.
 */
import { Logger, Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { NestFactory } from '@nestjs/core'
import { PrismaModule } from '../prisma/prisma.module'
import { PrismaService } from '../prisma/prisma.service'
import { TopicsModule } from '../topics/topics.module'
import { TopicsService } from '../topics/topics.service'

@Module({ imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule, TopicsModule] })
class BackfillModule {}

async function main() {
  const app = await NestFactory.createApplicationContext(BackfillModule, {
    logger: ['log', 'warn', 'error'],
  })
  const prisma = app.get(PrismaService)
  const topics = app.get(TopicsService)
  const logger = new Logger('TopicsBackfill')

  const users = await prisma.user.findMany({
    where: { sets: { some: { cards: { some: { topics: { none: {} } } } } } },
    select: { id: true },
  })
  logger.log(`Users with untagged cards: ${users.length}`)
  for (const user of users) {
    const { total, tagged } = await topics.classifyUntagged(user.id)
    logger.log(`User ${user.id}: ${tagged} of ${total} cards tagged`)
  }
  await app.close()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
