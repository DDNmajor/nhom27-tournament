import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../features/auth/AuthContext';
import { Button } from './ui';

// Thanh điều hướng chung. Owner: Huy (phần tài khoản), Khánh (bố cục).
export default function Layout() {
  const { user, checking, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <>
      <header className="site-header">
        <nav className="container">
          <Link to="/" className="brand">
            Nhóm 27 · Giải đấu
          </Link>
          <NavLink to="/tournaments" end>
            Giải đấu
          </NavLink>
          {user && <NavLink to="/tournaments/new">Tạo giải</NavLink>}
          {user && <NavLink to="/me/tournaments">Giải của tôi</NavLink>}
          {!checking && (
            <div className="nav-user">
              {user ? (
                <>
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
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}
