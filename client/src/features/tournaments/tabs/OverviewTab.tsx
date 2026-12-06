import { Card, TodoScreen } from '../../../components/ui';
import { bestOfLabel, formatDateTime } from '../../../lib/labels';
import RegistrationActions from '../../entries/RegistrationActions';
import { useTournament } from '../TournamentLayout';

// Owner: Khánh (việc #13). Nút đăng ký / check-in là component của Lợi (RegistrationActions),
// đã đặt sẵn bên dưới: Khánh không sửa phần bên trong nút, Lợi không sửa file này.

const overrideLabel: Record<string, string> = {
  semiFinal: 'Bán kết',
  final: 'Chung kết',
  winnersFinal: 'Chung kết nhánh thắng',
  losersFinal: 'Chung kết nhánh thua',
  grandFinal: 'Chung kết tổng',
};

/** /tournaments/:id */
export default function OverviewTab() {
  const { tournament: t, reload } = useTournament();
  const overrides = Object.entries(t.bestOfOverrides ?? {});

  return (
    <div className="stack">
      <RegistrationActions tournament={t} onChanged={reload} />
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
        owner="Khánh"
        task="#13"
        todo={['Ảnh bìa, xuống dòng cho giới thiệu/luật, bố cục đẹp hơn.']}
      />
    </div>
  );
}
