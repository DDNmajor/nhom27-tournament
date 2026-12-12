import { useState, type FormEvent } from 'react';
import { api, json } from '../../api/client';
import type { ChangePasswordInput, PublicUser, UpdateMeInput } from '../../api/types';
import { Alert, Button, ButtonLink, Card, PageHeader, TextField } from '../../components/ui';
import { useAuth } from './AuthContext';

// Owner: Huy (việc #19). Trang /me/settings, nằm trong RequireAuth nên luôn có user.

export default function SettingsPage() {
  const { user } = useAuth();
  if (!user) return null;

  return (
    <section className="stack">
      <PageHeader
        title="Cài đặt tài khoản"
        subtitle={user.email}
        actions={
          <ButtonLink to={`/users/${user.id}`} size="sm">
            Xem hồ sơ công khai
          </ButtonLink>
        }
      />
      {/* key: đổi tài khoản thì form nạp lại giá trị ban đầu. */}
      <ProfileForm key={user.id} user={user} />
      <PasswordForm />
    </section>
  );
}

/** Sửa tên hiển thị, nhân vật chính (PATCH /users/me). */
function ProfileForm({ user }: { user: PublicUser }) {
  const { updateUser } = useAuth();
  const [displayName, setDisplayName] = useState(user.displayName);
  const [mainCharacter, setMainCharacter] = useState(user.mainCharacter ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const unchanged =
    displayName.trim() === user.displayName &&
    (mainCharacter.trim() || null) === user.mainCharacter;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    if (!displayName.trim()) {
      setError('Tên hiển thị không được để trống');
      return;
    }
    setSubmitting(true);
    try {
      const body: UpdateMeInput = { displayName, mainCharacter };
      const next = await api<PublicUser>('/users/me', { method: 'PATCH', body: json(body) });
      updateUser(next);
      setDisplayName(next.displayName);
      setMainCharacter(next.mainCharacter ?? '');
      setSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card title="Hồ sơ">
      <form className="form" onSubmit={onSubmit} noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        {saved && <Alert tone="success">Đã lưu hồ sơ.</Alert>}
        <TextField
          label="Tên hiển thị"
          value={displayName}
          maxLength={64}
          onChange={(e) => setDisplayName(e.target.value)}
          required
        />
        <TextField
          label="Nhân vật chính"
          hint="Để trống nếu không muốn hiển thị."
          value={mainCharacter}
          maxLength={64}
          onChange={(e) => setMainCharacter(e.target.value)}
        />
        <div className="row">
          <Button type="submit" variant="primary" loading={submitting} disabled={unchanged}>
            Lưu hồ sơ
          </Button>
        </div>
      </form>
    </Card>
  );
}

/** Đổi mật khẩu (PATCH /users/me/password). Token đang dùng vẫn còn hiệu lực. */
function PasswordForm() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const confirmError = confirm && confirm !== newPassword ? 'Mật khẩu nhập lại không khớp' : null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaved(false);
    if (newPassword.length < 6) {
      setError('Mật khẩu mới cần ít nhất 6 ký tự');
      return;
    }
    if (newPassword !== confirm) {
      setError('Mật khẩu nhập lại không khớp');
      return;
    }
    setSubmitting(true);
    try {
      const body: ChangePasswordInput = { currentPassword, newPassword };
      await api('/users/me/password', { method: 'PATCH', body: json(body) });
      setCurrentPassword('');
      setNewPassword('');
      setConfirm('');
      setSaved(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Card title="Đổi mật khẩu">
      <form className="form" onSubmit={onSubmit} noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        {saved && (
          <Alert tone="success">Đã đổi mật khẩu. Lần đăng nhập sau dùng mật khẩu mới.</Alert>
        )}
        <TextField
          label="Mật khẩu hiện tại"
          type="password"
          autoComplete="current-password"
          value={currentPassword}
          onChange={(e) => setCurrentPassword(e.target.value)}
          required
        />
        <TextField
          label="Mật khẩu mới"
          type="password"
          autoComplete="new-password"
          hint="Từ 6 đến 72 ký tự."
          maxLength={72}
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          required
        />
        <TextField
          label="Nhập lại mật khẩu mới"
          type="password"
          autoComplete="new-password"
          value={confirm}
          error={confirmError}
          onChange={(e) => setConfirm(e.target.value)}
          required
        />
        <div className="row">
          <Button
            type="submit"
            variant="primary"
            loading={submitting}
            disabled={!currentPassword || !newPassword || !confirm}
          >
            Đổi mật khẩu
          </Button>
        </div>
      </form>
    </Card>
  );
}
