import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, AUTH_EXPIRED_EVENT, json, tokenStore } from '../../api/client';
import type { AuthResponse, PublicUser, Tournament } from '../../api/types';

// Owner: Huy. Mọi component lấy người đang đăng nhập bằng: const { user } = useAuth();

export interface RegisterInput {
  email: string;
  password: string;
  displayName: string;
  mainCharacter?: string;
}

interface AuthState {
  /** null = chưa đăng nhập. */
  user: PublicUser | null;
  /** true trong lúc kiểm tra token đã lưu khi mới mở web. */
  checking: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => void;
  /** Gọi sau khi sửa hồ sơ (PATCH /users/me) để thanh điều hướng đổi theo. */
  updateUser: (user: PublicUser) => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [checking, setChecking] = useState(() => tokenStore.get() !== null);

  // Mở web: nếu còn token thì hỏi server xem token còn dùng được không.
  useEffect(() => {
    if (!tokenStore.get()) return;
    api<PublicUser>('/auth/me')
      .then(setUser)
      .catch(() => tokenStore.clear())
      .finally(() => setChecking(false));
  }, []);

  // api() phát sự kiện này khi server trả 401 (token hết hạn).
  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener(AUTH_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(AUTH_EXPIRED_EVENT, onExpired);
  }, []);

  const accept = useCallback((res: AuthResponse) => {
    tokenStore.set(res.accessToken);
    setUser(res.user);
  }, []);

  const login = useCallback(
    async (email: string, password: string) =>
      accept(
        await api<AuthResponse>('/auth/login', { method: 'POST', body: json({ email, password }) }),
      ),
    [accept],
  );

  const register = useCallback(
    async (input: RegisterInput) =>
      accept(await api<AuthResponse>('/auth/register', { method: 'POST', body: json(input) })),
    [accept],
  );

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  const updateUser = useCallback((next: PublicUser) => setUser(next), []);

  const value = useMemo(
    () => ({ user, checking, login, register, logout, updateUser }),
    [user, checking, login, register, logout, updateUser],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth phải dùng bên trong <AuthProvider>');
  return ctx;
}

/**
 * Người đang xem có quản lý được giải không (ban tổ chức của giải hoặc quản trị).
 * Chỉ để ẩn/hiện nút; server vẫn tự kiểm tra quyền.
 */
export function canManage(user: PublicUser | null, tournament: Pick<Tournament, 'organizerId'>) {
  return !!user && (user.role === 'admin' || tournament.organizerId === user.id);
}
