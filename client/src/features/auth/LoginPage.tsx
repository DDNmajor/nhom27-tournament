import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Button, Card, PageHeader, TextField } from '../../components/ui';
import { useAuth } from './AuthContext';
import { safeNext } from './RequireAuth';

// Owner: Huy.
export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={next} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate(next, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-page">
      <PageHeader title="Đăng nhập" />
      <Card>
        <form className="form" onSubmit={onSubmit} noValidate>
          {error && <Alert tone="error">{error}</Alert>}
          {import.meta.env.DEV && (
            <Alert tone="info">
              Tài khoản mẫu (sau <code>npm run db:seed</code>): <code>btc@demo.test</code> (ban tổ
              chức), <code>p01@demo.test</code> … <code>p16@demo.test</code>, mật khẩu{' '}
              <code>123456</code>.
            </Alert>
          )}
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <TextField
            label="Mật khẩu"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <div className="row">
            <Button type="submit" variant="primary" loading={submitting}>
              Đăng nhập
            </Button>
            <span className="muted">
              Chưa có tài khoản?{' '}
              <Link to={`/register?next=${encodeURIComponent(next)}`}>Đăng ký</Link>
            </span>
          </div>
        </form>
      </Card>
    </section>
  );
}
