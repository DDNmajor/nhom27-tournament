import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <section>
      <h1>404</h1>
      <p className="muted">Không tìm thấy trang.</p>
      <Link to="/">Về trang chủ</Link>
    </section>
  );
}
