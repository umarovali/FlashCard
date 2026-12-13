import { NestFactory } from '@nestjs/core'
import { ValidationPipe } from '@nestjs/common'
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger'
import type { NestExpressApplication } from '@nestjs/platform-express'
import { AppModule } from './app.module'

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule)
  // Запросы приходят через прокси: nginx на этом же сервере, а перед ним — прокси хостинга
  // (у Jino HTTPS принимает их сервер). IP ученика берём из X-Forwarded-For, иначе лимиты
  // запросов считались бы общими на всех — все выглядели бы адресом прокси.
  // Доверяем заголовку только от известных прокси: локального и из TRUST_PROXY (IP или подсети
  // через запятую, например 81.177.136.0/24), — с других адресов его не подделать.
  const trustedProxies = (process.env.TRUST_PROXY ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  app.set('trust proxy', ['loopback', ...trustedProxies])
  // Чтобы при остановке сервера Telegram-бот корректно отключался (onModuleDestroy)
  app.enableShutdownHooks()
  const isProd = process.env.NODE_ENV === 'production'

  app.setGlobalPrefix('api')

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  )

  // В разработке разрешаем любой origin (удобно открывать сайт с телефона по IP).
  // В проде — только адреса из CORS_ORIGIN (через запятую).
  app.enableCors({
    origin: isProd ? (process.env.CORS_ORIGIN ?? '').split(',').filter(Boolean) : true,
    credentials: true,
  })

  if (!isProd) {
    const config = new DocumentBuilder()
      .setTitle('FlashCard API')
      .setVersion('1.0')
      .addBearerAuth()
      .build()
    SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config))
  }

  const port = process.env.PORT || 3001
  // На сервере HOST=127.0.0.1: наружу бэкенд открыт только через nginx
  await app.listen(port, process.env.HOST ?? '0.0.0.0')
  console.log(`Server running on http://localhost:${port}/api`)
  if (!isProd) console.log(`Swagger: http://localhost:${port}/api/docs`)
}

void bootstrap()
