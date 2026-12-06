import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Entry } from '../entries/entry.entity';
import { Tournament } from '../tournaments/tournament.entity';
import { User } from './user.entity';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

// Owner: Huy. Hồ sơ người chơi (GET /users/:id) do Khánh làm giao diện.
@Module({
  imports: [TypeOrmModule.forFeature([User, Entry, Tournament])],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService, TypeOrmModule],
})
export class UsersModule {}
