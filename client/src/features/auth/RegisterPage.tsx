import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Alert, Button, Card, PageHeader, TextField } from '../../components/ui';
import { useAuth } from './AuthContext';
import { safeNext } from './RequireAuth';

// Owner: Huy.
export default function RegisterPage() {
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const next = safeNext(params.get('next'));

  const [form, setForm] = useState({ email: '', password: '', displayName: '', mainCharacter: '' });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to={next} replace />;

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await register({ ...form, mainCharacter: form.mainCharacter.trim() || undefined });
      navigate(next, { replace: true });
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-page">
      <PageHeader title="Tạo tài khoản" />
      <Card>
        <form className="form" onSubmit={onSubmit} noValidate>
          {error && <Alert tone="error">{error}</Alert>}
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            value={form.email}
            onChange={set('email')}
            required
          />
          <TextField
            label="Mật khẩu"
            type="password"
            autoComplete="new-password"
            hint="Ít nhất 6 ký tự."
            value={form.password}
            onChange={set('password')}
            required
          />
          <TextField
            label="Tên hiển thị"
            hint="Tên trong game, hiện trên nhánh đấu."
            maxLength={64}
            value={form.displayName}
            onChange={set('displayName')}
            required
          />
          <TextField
            label="Nhân vật chính (không bắt buộc)"
            maxLength={64}
            value={form.mainCharacter}
            onChange={set('mainCharacter')}
          />
          <div className="row">
            <Button type="submit" variant="primary" loading={submitting}>
              Tạo tài khoản
            </Button>
            <span className="muted">
              Đã có tài khoản? <Link to={`/login?next=${encodeURIComponent(next)}`}>Đăng nhập</Link>
            </span>
          </div>
        </form>
      </Card>
    </section>
  );
}
