import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRole } from '../../users/user.entity';
import type { AuthRequest } from './jwt-auth.guard';

/** Danh sách vai trò được gọi API. Dùng qua `@Auth(UserRole.Admin)`. */
export const Roles = Reflector.createDecorator<UserRole[]>();

/** Chạy sau JwtAuthGuard: chặn người không có vai trò yêu cầu. */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride(Roles, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!roles || roles.length === 0) return true;
    const { user } = context.switchToHttp().getRequest<AuthRequest>();
    if (user && roles.includes(user.role)) return true;
    throw new ForbiddenException('Bạn không có quyền làm việc này');
  }
}
