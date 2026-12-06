import { useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  CheckboxField,
  EmptyState,
  Loading,
  PageHeader,
  SelectField,
  TextAreaField,
  TextField,
} from '../../components/ui';
import {
  matchStatusLabel,
  matchStatusTone,
  tournamentStatusLabel,
  tournamentStatusTone,
} from '../../lib/labels';
import type { MatchStatus, TournamentStatus } from '../../api/types';

// Trang mẫu (chỉ có khi chạy dev): /dev/ui. Xem nhanh mọi thành phần trong components/ui.
export default function UiKitPage() {
  const [checked, setChecked] = useState(true);

  return (
    <div className="stack">
      <PageHeader
        title="Bộ giao diện chung"
        subtitle={
          <>
            Import từ <code>components/ui</code>. Nhãn và màu trạng thái ở{' '}
            <code>lib/labels.ts</code>.
          </>
        }
        actions={<Button variant="primary">Nút chính</Button>}
      />

      <Card title="Nút">
        <div className="row">
          <Button variant="primary">primary</Button>
          <Button>secondary</Button>
          <Button variant="danger">danger</Button>
          <Button variant="ghost">ghost</Button>
          <Button variant="primary" loading>
            loading
          </Button>
          <Button disabled>disabled</Button>
          <Button size="sm">sm</Button>
          <ButtonLink to="/tournaments">ButtonLink</ButtonLink>
        </div>
      </Card>

      <Card title="Nhãn trạng thái">
        <div className="stack">
          <div className="row">
            {(Object.keys(tournamentStatusLabel) as TournamentStatus[]).map((s) => (
              <Badge key={s} tone={tournamentStatusTone[s]}>
                {tournamentStatusLabel[s]}
              </Badge>
            ))}
          </div>
          <div className="row">
            {(Object.keys(matchStatusLabel) as MatchStatus[]).map((s) => (
              <Badge key={s} tone={matchStatusTone[s]}>
                {matchStatusLabel[s]}
              </Badge>
            ))}
          </div>
        </div>
      </Card>

      <Card title="Ô nhập">
        <form className="form" onSubmit={(e) => e.preventDefault()}>
          <TextField label="Tên giải" placeholder="Weekly #6" hint="Tối đa 120 ký tự." />
          <TextField label="Có lỗi" defaultValue="x" error="Tên giải quá ngắn" />
          <SelectField
            label="Số ván"
            options={[1, 3, 5, 7].map((n) => ({ value: n, label: `Bo${n}` }))}
            defaultValue={3}
          />
          <TextAreaField label="Luật" rows={3} />
          <CheckboxField
            label="Cần ban tổ chức duyệt"
            hint="Tắt: đăng ký là được tham gia luôn."
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
          />
        </form>
      </Card>

      <Card title="Thông báo, đang tải, rỗng">
        <div className="stack">
          <Alert tone="info">Thông tin.</Alert>
          <Alert tone="success" title="Đã lưu">
            Giải đã được cập nhật.
          </Alert>
          <Alert tone="warning">Còn 3 người chưa check-in.</Alert>
          <Alert tone="error" title="Không lưu được">
            Tên giải không được để trống.
          </Alert>
          <Loading />
          <EmptyState title="Chưa có giải nào">Bấm Tạo giải để bắt đầu.</EmptyState>
        </div>
      </Card>

      <Card title="Bảng">
        <table className="table">
          <thead>
            <tr>
              <th>Người chơi</th>
              <th>Trạng thái</th>
              <th className="table-num">Hạt giống</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Akira</td>
              <td>
                <Badge tone="success">Đã duyệt</Badge>
              </td>
              <td className="table-num">1</td>
            </tr>
            <tr>
              <td>Bình An</td>
              <td>
                <Badge tone="warning">Chờ duyệt</Badge>
              </td>
              <td className="table-num">2</td>
            </tr>
          </tbody>
        </table>
      </Card>
    </div>
  );
}
