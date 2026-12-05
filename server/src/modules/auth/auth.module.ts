import { Module } from '@nestjs/common';
import { UsersModule } from '../users/users.module';

// Owner: Huy (tuần 1).
// TODO: POST /auth/register, POST /auth/login (bcryptjs + @nestjs/jwt),
// JwtStrategy (passport-jwt), JwtAuthGuard, RolesGuard + decorator @Roles(...).
@Module({
  imports: [UsersModule],
})
export class AuthModule {}
