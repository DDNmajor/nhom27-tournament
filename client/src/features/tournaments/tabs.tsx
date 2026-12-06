import { Card, TodoScreen } from '../../components/ui';
import { bestOfLabel, formatDateTime } from '../../lib/labels';
import { useTournament } from './TournamentLayout';

// Các tab công khai của trang giải. Owner: Lợi (#13, #18); nút đăng ký / check-in: Dũng (#14).
// Tách mỗi tab ra file riêng khi bắt đầu làm thật.

const overrideLabel: Record<string, string> = {
  semiFinal: 'Bán kết',
  final: 'Chung kết',
  winnersFinal: 'Chung kết nhánh thắng',
  losersFinal: 'Chung kết nhánh thua',
  grandFinal: 'Chung kết tổng',
};

/** /tournaments/:id */
export function OverviewTab() {
  const { tournament: t } = useTournament();
  const overrides = Object.entries(t.bestOfOverrides ?? {});

  return (
    <div className="stack">
      <Card title="Thông tin">
        <table className="table">
          <tbody>
            <tr>
              <th>Số người tối đa</th>
              <td>{t.maxParticipants}</td>
            </tr>
            <tr>
              <th>Số ván</th>
              <td>
                {bestOfLabel(t.bestOf)}
                {overrides.map(([key, value]) => (
                  <span key={key}>
                    {' '}
                    · {overrideLabel[key] ?? key} {bestOfLabel(value)}
                  </span>
                ))}
              </td>
            </tr>
            <tr>
              <th>Đăng ký</th>
              <td>
                {t.requireApproval ? 'Ban tổ chức duyệt từng người' : 'Đăng ký là được tham gia'}
              </td>
            </tr>
            <tr>
              <th>Hạn đăng ký</th>
              <td>{formatDateTime(t.registrationEndsAt)}</td>
            </tr>
            <tr>
              <th>Check-in</th>
              <td>{formatDateTime(t.checkInStartsAt)}</td>
            </tr>
            <tr>
              <th>Bắt đầu</th>
              <td>{formatDateTime(t.startsAt)}</td>
            </tr>
          </tbody>
        </table>
      </Card>
      {t.description && <Card title="Giới thiệu">{t.description}</Card>}
      {t.rules && <Card title="Luật">{t.rules}</Card>}
      <TodoScreen
        title="Phần còn thiếu của tab Tổng quan"
        owner="Lợi + Dũng"
        task="#13, #14"
        todo={[
          'Lợi: ảnh bìa, xuống dòng cho giới thiệu/luật, bố cục đẹp hơn.',
          'Dũng: nút Đăng ký / Hủy đăng ký / Check-in đổi theo trạng thái giải và người xem (bảng trong trang thiết kế, mục Danh sách màn hình).',
        ]}
      />
    </div>
  );
}

/** /tournaments/:id/participants */
export function ParticipantsTab() {
  return (
    <TodoScreen
      title="Người chơi"
      owner="Lợi"
      task="#18"
      todo={[
        'Bảng người chơi: tên, hạt giống, trạng thái duyệt (entryStatusLabel), đã check-in chưa.',
        'API: GET /tournaments/:id/entries (Dũng làm, việc #14). Trong lúc chờ, thống nhất dạng dữ liệu với Dũng trên Swagger.',
        'Bấm tên mở hồ sơ /users/:userId.',
      ]}
    />
  );
}

/** /tournaments/:id/results */
export function ResultsTab() {
  return (
    <TodoScreen
      title="Kết quả"
      owner="Lợi"
      task="#18"
      todo={[
        'Thứ hạng cuối (top 8) khi giải đã kết thúc; giải chưa xong thì báo "Chưa có kết quả".',
        'Có thể tính từ nhánh đấu: GET /tournaments/:id/bracket (đã chạy được, xem docs/bracket.md), hoặc dùng API thứ hạng của Hòa (việc #15).',
      ]}
    />
  );
}
