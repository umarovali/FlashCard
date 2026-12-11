/**
 * Создать коды приглашения для закрытого теста:
 *
 *   npm run build && npm run invites -- 10            (10 кодов)
 *   npm run invites -- 1 "Айбек, 9 класс"             (один код с заметкой)
 *   npm run invites -- 10 "канал" --post              (и опубликовать постом в TELEGRAM_CHANNEL)
 *
 * Коды также создаются и видны в панели аналитики.
 */
import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { NestFactory } from '@nestjs/core'
import { PrismaModule } from '../prisma/prisma.module'
import { InvitesModule } from '../invites/invites.module'
import { InvitesService } from '../invites/invites.service'
import { ChannelService } from '../invites/channel.service'

@Module({ imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule, InvitesModule] })
class CreateInvitesModule {}

async function main() {
  const post = process.argv.includes('--post')
  const args = process.argv.slice(2).filter((a) => a !== '--post')
  const count = Math.max(1, Math.min(100, Number(args[0]) || 1))
  const note = args.slice(1).join(' ') || undefined
  const app = await NestFactory.createApplicationContext(CreateInvitesModule, { logger: ['error'] })
  const codes = await app.get(InvitesService).create(count, note)
  console.log(codes.join('\n'))
  if (post) {
    const channel = app.get(ChannelService)
    if (!channel.enabled) throw new Error('Укажите TELEGRAM_CHANNEL в .env — некуда публиковать')
    await channel.publish(codes)
    console.log(`Опубликовано в канале ${process.env.TELEGRAM_CHANNEL}`)
  }
  await app.close()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
