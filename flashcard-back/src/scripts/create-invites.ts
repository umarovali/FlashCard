/**
 * Создать коды приглашения для закрытого теста:
 *
 *   npm run build && npm run invites -- 10            (10 кодов)
 *   npm run invites -- 1 "Айбек, 9 класс"             (один код с заметкой)
 *
 * Коды также создаются и видны в панели аналитики.
 */
import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { NestFactory } from '@nestjs/core'
import { PrismaModule } from '../prisma/prisma.module'
import { InvitesModule } from '../invites/invites.module'
import { InvitesService } from '../invites/invites.service'

@Module({ imports: [ConfigModule.forRoot({ isGlobal: true }), PrismaModule, InvitesModule] })
class CreateInvitesModule {}

async function main() {
  const count = Math.max(1, Math.min(100, Number(process.argv[2]) || 1))
  const note = process.argv.slice(3).join(' ') || undefined
  const app = await NestFactory.createApplicationContext(CreateInvitesModule, { logger: ['error'] })
  const codes = await app.get(InvitesService).create(count, note)
  console.log(codes.join('\n'))
  await app.close()
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
