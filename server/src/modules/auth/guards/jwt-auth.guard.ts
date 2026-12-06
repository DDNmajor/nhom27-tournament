import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import type { AuthUser, JwtPayload } from '../auth-user';

export type AuthRequest = Request & { user?: AuthUser };

function bearerToken(req: Request): string | null {
  const [scheme, token] = req.headers.authorization?.split(' ') ?? [];
  return scheme === 'Bearer' && token ? token : null;
}

/**
 * Bắt buộc đăng nhập. Đọc header `Authorization: Bearer <token>`, kiểm tra chữ ký
 * rồi gắn `request.user`. Thường dùng qua decorator `@Auth()` thay vì gọi trực tiếp.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  /** true: không có token (hoặc token hỏng) vẫn cho qua, chỉ là `request.user` rỗng. */
  protected readonly optional: boolean = false;

  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<AuthRequest>();
    const token = bearerToken(req);
    if (!token) {
      if (this.optional) return true;
      throw new UnauthorizedException('Cần đăng nhập');
    }
    try {
      const payload = await this.jwt.verifyAsync<JwtPayload>(token);
      req.user = { id: payload.sub, role: payload.role, displayName: payload.name };
    } catch {
      if (this.optional) return true;
      throw new UnauthorizedException('Phiên đăng nhập hết hạn, hãy đăng nhập lại');
    }
    return true;
  }
}

/**
 * Đăng nhập hay không đều được, nhưng nếu có token thì gắn `request.user`.
 * Dùng cho API công khai mà trả thêm thông tin khi đã đăng nhập
 * (ví dụ trang giải trả thêm "lượt đăng ký của tôi").
 */
@Injectable()
export class OptionalJwtAuthGuard extends JwtAuthGuard {
  protected override readonly optional: boolean = true;
}
