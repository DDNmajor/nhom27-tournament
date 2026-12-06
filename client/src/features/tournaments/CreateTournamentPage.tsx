import { TodoScreen } from '../../components/ui';

// Owner: Dũng (việc #10). Route đã bọc RequireAuth: tới được đây là đã đăng nhập.
export default function CreateTournamentPage() {
  return (
    <TodoScreen
      title="Tạo giải"
      owner="Dũng"
      task="#10"
      todo={[
        'Form: tên, game, giới thiệu, luật, thể thức, số người tối đa, ảnh bìa (dán link), các mốc thời gian.',
        'Ô chọn Bo1 / Bo3 / Bo5 / Bo7 cho cả giải.',
        'Ô tick "Chỉnh riêng vòng đặc biệt": loại trực tiếp → bán kết, chung kết; nhánh thắng/thua → chung kết nhánh thắng, nhánh thua, chung kết tổng; vòng bảng → ẩn ô tick.',
        'Ô tick "Cần ban tổ chức duyệt".',
        'Gửi POST /tournaments (đã có, cần đăng nhập). Lỗi từ server hiện bằng <Alert tone="error">. Tạo xong chuyển tới /tournaments/:id/manage.',
        'Dùng TextField, SelectField, CheckboxField, Button trong components/ui (mẫu ở /dev/ui).',
      ]}
    />
  );
}
