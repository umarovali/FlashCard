import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { APP_GUARD } from '@nestjs/core'
import { ThrottlerModule } from '@nestjs/throttler'
import { PrismaModule } from './prisma/prisma.module'
import { AuthModule } from './auth/auth.module'
import { UsersModule } from './users/users.module'
import { SetsModule } from './sets/sets.module'
import { CardsModule } from './cards/cards.module'
import { ScanModule } from './scan/scan.module'
import { ProgressModule } from './progress/progress.module'
import { QuizModule } from './quiz/quiz.module'
import { TopicsModule } from './topics/topics.module'
import { FeedbackModule } from './feedback/feedback.module'
import { TtsModule } from './tts/tts.module'
import { WordsModule } from './words/words.module'
import { StoriesModule } from './stories/stories.module'
import { EventsModule } from './events/events.module'
import { AdminModule } from './admin/admin.module'
import { UserThrottlerGuard } from './common/user-throttler.guard'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // По умолчанию 120 запросов в минуту на ученика (без входа — на IP); для OTP и сканера строже
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    PrismaModule,
    AuthModule,
    UsersModule,
    SetsModule,
    CardsModule,
    ScanModule,
    ProgressModule,
    QuizModule,
    TopicsModule,
    FeedbackModule,
    TtsModule,
    WordsModule,
    StoriesModule,
    EventsModule,
    AdminModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: UserThrottlerGuard }],
})
export class AppModule {}
