import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { databaseConfig } from './config/database.config';
import { AuthModule } from './modules/auth/auth.module';
import { BracketsModule } from './modules/brackets/brackets.module';
import { EntriesModule } from './modules/entries/entries.module';
import { HealthModule } from './modules/health/health.module';
import { ImagesModule } from './modules/images/images.module';
import { MatchesModule } from './modules/matches/matches.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { RealtimeModule } from './modules/realtime/realtime.module';
import { TournamentsModule } from './modules/tournaments/tournaments.module';
import { UsersModule } from './modules/users/users.module';

@Module({
  imports: [
    // Đọc .env ở thư mục server trước, rồi tới .env ở thư mục gốc repo.
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../.env'] }),
    TypeOrmModule.forRootAsync({ useFactory: databaseConfig, inject: [ConfigService] }),
    HealthModule,
    RealtimeModule,
    UsersModule,
    AuthModule,
    TournamentsModule,
    EntriesModule,
    BracketsModule,
    MatchesModule,
    NotificationsModule,
    ImagesModule,
  ],
})
export class AppModule {}
