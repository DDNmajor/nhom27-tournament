import { Navigate, Outlet, useLocation, useOutletContext } from 'react-router-dom';
import { Loading } from '../../components/ui';
import { useAuth } from './AuthContext';

/**
 * Bọc các route cần đăng nhập (trong App.tsx). Chưa đăng nhập thì chuyển sang /login,
 * đăng nhập xong quay lại đúng trang đang mở. Context của route cha (ví dụ useTournament())
 * được chuyển tiếp nguyên vẹn xuống route con.
 */
export default function RequireAuth() {
  const { user, checking } = useAuth();
  const location = useLocation();
  const parentContext = useOutletContext();

  if (checking) return <Loading label="Đang kiểm tra đăng nhập…" />;
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    return <Navigate to={`/login?next=${next}`} replace />;
  }
  return <Outlet context={parentContext} />;
}

/** Đường dẫn để quay lại sau khi đăng nhập; chỉ nhận đường dẫn nội bộ. */
export function safeNext(raw: string | null): string {
  return raw && raw.startsWith('/') && !raw.startsWith('//') ? raw : '/';
}
