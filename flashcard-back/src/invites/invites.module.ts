import { Module } from '@nestjs/common'
import { InvitesService } from './invites.service'
import { ChannelService } from './channel.service'

@Module({
  providers: [InvitesService, ChannelService],
  exports: [InvitesService, ChannelService],
})
export class InvitesModule {}
