import { type User, UserRole } from '../users/user.entity';

/** Số vòng băm bcrypt, dùng chung cho đăng ký và đổi mật khẩu. */
export const BCRYPT_ROUNDS = 10;

/**
 * Người đang gọi API, lấy từ JWT. JwtAuthGuard gắn vào `request.user`;
 * controller lấy ra bằng `@CurrentUser() user: AuthUser`.
 */
export interface AuthUser {
  id: number;
  role: UserRole;
  displayName: string;
}

/** Nội dung bên trong JWT. */
export interface JwtPayload {
  sub: number;
  role: UserRole;
  name: string;
}

/** Thông tin tài khoản được phép trả về client (không có passwordHash). */
export interface PublicUser {
  id: number;
  email: string;
  displayName: string;
  role: UserRole;
  mainCharacter: string | null;
}

export interface AuthResponse {
  accessToken: string;
  user: PublicUser;
}

export function toPublicUser(user: User): PublicUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role,
    mainCharacter: user.mainCharacter,
  };
}

export const isAdmin = (user: AuthUser | undefined) => user?.role === UserRole.Admin;
