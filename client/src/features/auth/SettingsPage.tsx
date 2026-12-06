import { TodoScreen } from '../../components/ui';

// Owner: Huy (việc #19).
export default function SettingsPage() {
  return (
    <TodoScreen
      title="Sửa hồ sơ"
      owner="Huy"
      task="#19"
      todo={[
        'Form sửa tên hiển thị, nhân vật chính (API: PATCH /users/me).',
        'Form đổi mật khẩu: mật khẩu cũ + mật khẩu mới (API: PATCH /users/me/password).',
        'Lưu xong cập nhật lại user trong AuthContext.',
      ]}
    />
  );
}
