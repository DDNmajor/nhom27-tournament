import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Entry } from '../entries/entry.entity';
import { RealtimeModule } from '../realtime/realtime.module';
import { Notification } from './notification.entity';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

// Owner: Huy (việc #26). Module này không import module nghiệp vụ nào (giải, trận, nhánh) nên
// module nào cũng import được mà không bị vòng lặp.
@Module({
  imports: [TypeOrmModule.forFeature([Notification, Entry]), RealtimeModule],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
