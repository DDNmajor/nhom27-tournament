import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import { NotificationBell } from '../features/notifications/NotificationBell';
import { Button } from './ui';
import './Layout.css';

// Thanh điều hướng chung. Owner: Huy (phần tài khoản), Khánh (bố cục).
export default function Layout() {
  const { user, checking, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="app-shell">
      <header className="site-header">
        <nav className="container">
          <Link to="/" className="brand">
            <span className="brand-mark" aria-hidden>
              27
            </span>
            <span>Nhóm 27 - Giải đấu</span>
          </Link>
          <NavLink to="/" end>
            Trang chủ
          </NavLink>
          <NavLink to="/tournaments" end>
            Giải đấu
          </NavLink>
          {user && <NavLink to="/tournaments/new">Tạo giải</NavLink>}
          {user && <NavLink to="/me/tournaments">Giải của tôi</NavLink>}
          {!checking && (
            <div className="nav-user">
              {user ? (
                <>
                  <NotificationBell key={user.id} userId={user.id} />
                  <NavLink to="/me/settings">{user.displayName}</NavLink>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      logout();
                      navigate('/');
                    }}
                  >
                    Đăng xuất
                  </Button>
                </>
              ) : (
                <>
                  <NavLink to="/login">Đăng nhập</NavLink>
                  <NavLink to="/register">Đăng ký</NavLink>
                </>
              )}
            </div>
          )}
        </nav>
      </header>
      <main className="container app-main">
        <Outlet />
      </main>
      <footer className="site-footer">
        <div className="container site-footer-inner">
          <span>Nhóm 27 · Giải đấu game</span>
          <span>Bài tập nhóm DV Web</span>
        </div>
      </footer>
    </div>
  );
}
