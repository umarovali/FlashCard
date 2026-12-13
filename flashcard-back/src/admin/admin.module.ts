import { Module } from '@nestjs/common'
import { AuthModule } from '../auth/auth.module'
import { UsersModule } from '../users/users.module'
import { InvitesModule } from '../invites/invites.module'
import { ScanModule } from '../scan/scan.module'
import { StoriesModule } from '../stories/stories.module'
import { AdminController } from './admin.controller'
import { AdminGuard } from './admin.guard'
import { AnalyticsService } from './analytics.service'

@Module({
  imports: [AuthModule, UsersModule, InvitesModule, ScanModule, StoriesModule],
  controllers: [AdminController],
  providers: [AnalyticsService, AdminGuard],
})
export class AdminModule {}
