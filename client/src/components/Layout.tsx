import { Link, Outlet } from 'react-router-dom';

export default function Layout() {
  return (
    <>
      <header className="site-header">
        <nav className="container">
          <Link to="/" className="brand">
            Nhóm 27 · Giải đấu
          </Link>
          <Link to="/tournaments">Giải đấu</Link>
          <Link to="/login">Đăng nhập</Link>
        </nav>
      </header>
      <main className="container">
        <Outlet />
      </main>
    </>
  );
}
