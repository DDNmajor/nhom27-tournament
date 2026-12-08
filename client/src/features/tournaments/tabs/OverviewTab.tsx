import type { TournamentStatus } from '../../../api/types';
import { ButtonLink, Card } from '../../../components/ui';
import { bestOfLabel, formatDateTime, formatLabel } from '../../../lib/labels';
import RegistrationActions from '../../entries/RegistrationActions';
import { useTournament } from '../TournamentLayout';
import './OverviewTab.css';

// Owner: Khánh (việc #13). Nút đăng ký / check-in là component của Lợi (RegistrationActions),
// đã đặt sẵn bên dưới: Khánh không sửa phần bên trong nút, Lợi không sửa file này.

const overrideLabel: Record<string, string> = {
  semiFinal: 'Bán kết',
  final: 'Chung kết',
  winnersFinal: 'Chung kết nhánh thắng',
  losersFinal: 'Chung kết nhánh thua',
  grandFinal: 'Chung kết tổng',
};

type StepState = 'upcoming' | 'active' | 'done';

function timelineStates(status: TournamentStatus): [StepState, StepState, StepState] {
  switch (status) {
    case 'registration':
      return ['active', 'upcoming', 'upcoming'];
    case 'check_in':
      return ['done', 'active', 'upcoming'];
    case 'ongoing':
      return ['done', 'done', 'active'];
    case 'finished':
      return ['done', 'done', 'done'];
    default:
      return ['upcoming', 'upcoming', 'upcoming'];
  }
}

/** /tournaments/:id */
export default function OverviewTab() {
  const { tournament: t, reload } = useTournament();
  const overrides = Object.entries(t.bestOfOverrides ?? {});
  const [regState, checkInState, startState] = timelineStates(t.status);

  return (
    <div className="ov-layout">
      <div className="ov-main">
        <Card title="Thông tin">
          <div className="ov-specs">
            <div className="ov-spec-item">
              <span className="ov-spec-label">Thể thức</span>
              <span className="ov-spec-value">{formatLabel[t.format]}</span>
            </div>
            <div className="ov-spec-item">
              <span className="ov-spec-label">Số người tối đa</span>
              <span className="ov-spec-value">{t.maxParticipants}</span>
            </div>
            <div className="ov-spec-item">
              <span className="ov-spec-label">Số ván</span>
              <span className="ov-spec-value">
                {bestOfLabel(t.bestOf)}
                {overrides.map(([key, value]) => (
                  <span key={key}>
                    {' '}
                    · {overrideLabel[key] ?? key} {bestOfLabel(value)}
                  </span>
                ))}
              </span>
            </div>
            <div className="ov-spec-item">
              <span className="ov-spec-label">Đăng ký</span>
              <span className="ov-spec-value">
                {t.requireApproval ? 'Ban tổ chức duyệt' : 'Tự động duyệt'}
              </span>
            </div>
          </div>
        </Card>

        <Card title="Giới thiệu">
          {t.coverUrl && (
            <img src={t.coverUrl} alt={t.name} className="ov-cover-preview" loading="lazy" />
          )}
          {t.description?.trim() ? (
            <p className="ov-prose">{t.description}</p>
          ) : (
            <p className="ov-prose-empty">Chưa có giới thiệu.</p>
          )}
        </Card>

        <Card title="Luật">
          {t.rules?.trim() ? (
            <p className="ov-prose">{t.rules}</p>
          ) : (
            <p className="ov-prose-empty">Chưa có luật.</p>
          )}
        </Card>
      </div>

      <aside className="ov-sidebar" aria-label="Đăng ký và lịch trình">
        <Card title="Đăng ký & Check-in" className="ov-action-card">
          <div className="ov-action-body">
            <RegistrationActions tournament={t} onChanged={reload} />
            <div className="ov-quick-links">
              <ButtonLink to={`/tournaments/${t.id}/participants`} variant="secondary" size="sm">
                Người chơi
              </ButtonLink>
              <ButtonLink to={`/tournaments/${t.id}/bracket`} variant="ghost" size="sm">
                Nhánh đấu
              </ButtonLink>
            </div>
          </div>
        </Card>

        <Card title="Lịch trình">
          <ol className="ov-timeline">
            <li className="ov-step" data-state={regState}>
              <span className="ov-step-dot" aria-hidden />
              <div className="ov-step-content">
                <span className="ov-step-title">Hạn đăng ký</span>
                <span className="ov-step-time">{formatDateTime(t.registrationEndsAt)}</span>
              </div>
            </li>
            <li className="ov-step" data-state={checkInState}>
              <span className="ov-step-dot" aria-hidden />
              <div className="ov-step-content">
                <span className="ov-step-title">Mở check-in</span>
                <span className="ov-step-time">{formatDateTime(t.checkInStartsAt)}</span>
              </div>
            </li>
            <li className="ov-step" data-state={startState}>
              <span className="ov-step-dot" aria-hidden />
              <div className="ov-step-content">
                <span className="ov-step-title">Bắt đầu</span>
                <span className="ov-step-time">{formatDateTime(t.startsAt)}</span>
              </div>
            </li>
          </ol>
        </Card>
      </aside>
    </div>
  );
}
