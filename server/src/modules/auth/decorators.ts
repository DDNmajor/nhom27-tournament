import { applyDecorators, createParamDecorator, ExecutionContext, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { UserRole } from '../users/user.entity';
import { JwtAuthGuard, OptionalJwtAuthGuard, type AuthRequest } from './guards/jwt-auth.guard';
import { Roles, RolesGuard } from './guards/roles.guard';

/**
 * Bắt buộc đăng nhập; truyền thêm vai trò nếu chỉ vai trò đó được gọi.
 *
 *   @Auth()                  // ai đăng nhập cũng được
 *   @Auth(UserRole.Admin)    // chỉ quản trị
 *
 * Quyền "ban tổ chức của giải" không phải vai trò: dùng `@ManageTournament()`
 * (modules/tournaments/tournament-access.ts) hoặc gọi `assertCanManage(...)` trong service.
 */
export function Auth(...roles: UserRole[]) {
  return applyDecorators(
    Roles(roles),
    UseGuards(JwtAuthGuard, RolesGuard),
    ApiBearerAuth(),
    ApiUnauthorizedResponse({ description: 'Chưa đăng nhập hoặc token hết hạn' }),
    ApiForbiddenResponse({ description: 'Không đủ quyền' }),
  );
}

/** Không bắt buộc đăng nhập; nếu có token thì `@CurrentUser()` trả về người đó, không thì undefined. */
export function OptionalAuth() {
  return applyDecorators(UseGuards(OptionalJwtAuthGuard), ApiBearerAuth());
}

/** Lấy người đang đăng nhập trong controller: `@CurrentUser() user: AuthUser`. */
export const CurrentUser = createParamDecorator(
  (_data: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AuthRequest>().user,
);
