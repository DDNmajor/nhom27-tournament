import { useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { api, json } from '../../api/client';
import type { EntryListResponse, EntryView, RegisterEntryInput, Tournament } from '../../api/types';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  CheckboxField,
  Loading,
  TextAreaField,
  TextField,
} from '../../components/ui';
import { entryStatusLabel, entryStatusTone, formatDateTime } from '../../lib/labels';
import { RealtimeEvent } from '../../lib/realtime-events';
import { useTournamentRoom } from '../../lib/socket';
import { useApi } from '../../lib/useApi';
import { useAuth } from '../auth/AuthContext';
import './RegistrationActions.css';

// Owner: Lợi (việc #14). Khánh đã đặt sẵn component này vào tab Tổng quan
// (tournaments/tabs/OverviewTab.tsx); Lợi chỉ sửa file này, không cần sửa tab của Khánh.
// Nút đổi theo trạng thái giải và lượt đăng ký của người xem. Server kiểm tra lại mọi luật
// (docs/entries.md, mục Phần ghi); ở đây chỉ hiện đúng nút.

/** Giống MAX_TEAM_MEMBERS ở server (entries/dto/register-entry.dto.ts). */
const MAX_TEAM_MEMBERS = 10;

export interface RegistrationActionsProps {
  tournament: Tournament;
  /** Gọi sau khi đăng ký / hủy / check-in xong để trang giải tải lại. */
  onChanged: () => void;
}

export default function RegistrationActions({ tournament, onChanged }: RegistrationActionsProps) {
  const { user } = useAuth();
  const location = useLocation();
  const {
    data,
    error: loadError,
    loading,
    reload,
  } = useApi<EntryListResponse>(`/tournaments/${tournament.id}/entries`);
  useTournamentRoom(tournament.id, { [RealtimeEvent.EntriesUpdated]: reload });

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmingWithdraw, setConfirmingWithdraw] = useState(false);

  if (loading && !data) return <Loading />;
  if (loadError) {
    return (
      <Alert tone="error" title="Không tải được danh sách đăng ký">
        {loadError}
      </Alert>
    );
  }
  if (!data) return null;

  const { status } = tournament;
  const mine = user ? data.items.find((entry) => entry.player.userId === user.id) : undefined;
  // Lượt chờ duyệt cũng giữ chỗ, lượt bị loại thì không (giống server).
  const taken = data.counts.pending + data.counts.approved;
  const full = taken >= data.maxParticipants;

  /** Gọi API rồi tải lại cả danh sách lẫn trang giải. Lỗi cũng tải lại: danh sách có thể đã đổi. */
  async function run(request: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await request();
      setConfirmingWithdraw(false);
      onChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
      reload();
    }
  }

  const base = `/tournaments/${tournament.id}`;
  const register = (input: RegisterEntryInput) =>
    run(() => api<EntryView>(`${base}/entries`, { method: 'POST', body: json(input) }));
  const withdraw = () => run(() => api(`${base}/entries/me`, { method: 'DELETE' }));
  const checkIn = () => run(() => api<EntryView>(`${base}/check-in`, { method: 'POST' }));

  const slots = (status === 'registration' || status === 'check_in') && (
    <p className="reg-slots">
      Đã đăng ký <strong>{taken}</strong> / {data.maxParticipants}
      {status === 'check_in' && (
        <>
          {' '}
          · Đã check-in <strong>{data.counts.checkedIn}</strong> / {data.counts.approved}
        </>
      )}
    </p>
  );

  return (
    <div className="reg-actions">
      {slots}
      {mine ? (
        <MyEntryPanel
          tournament={tournament}
          entry={mine}
          busy={busy}
          confirmingWithdraw={confirmingWithdraw}
          onCheckIn={checkIn}
          onAskWithdraw={() => {
            setConfirmingWithdraw(true);
            setError(null);
          }}
          onCancelWithdraw={() => setConfirmingWithdraw(false)}
          onWithdraw={withdraw}
        />
      ) : status === 'draft' ? (
        <p className="reg-note">Giải còn là bản nháp. Mở đăng ký ở trang Thiết lập.</p>
      ) : status !== 'registration' ? (
        <ClosedNote tournament={tournament} loggedIn={!!user} loginPath={location.pathname} />
      ) : full ? (
        <p className="reg-note">Giải đã đủ {data.maxParticipants} người.</p>
      ) : user ? (
        <RegisterForm tournament={tournament} busy={busy} onSubmit={register} onError={setError} />
      ) : (
        <ButtonLink to={`/login?next=${encodeURIComponent(location.pathname)}`} variant="primary">
          Đăng nhập để đăng ký
        </ButtonLink>
      )}
      {error && <Alert tone="error">{error}</Alert>}
    </div>
  );
}

/** Chưa đăng ký mà giải không còn nhận đăng ký. */
function ClosedNote({
  tournament,
  loggedIn,
  loginPath,
}: {
  tournament: Tournament;
  loggedIn: boolean;
  loginPath: string;
}) {
  if (tournament.status === 'check_in') {
    return loggedIn ? (
      <p className="reg-note">Đã hết hạn đăng ký.</p>
    ) : (
      <>
        <p className="reg-note">Đã hết hạn đăng ký. Bạn đã đăng ký? Đăng nhập để check-in.</p>
        <ButtonLink to={`/login?next=${encodeURIComponent(loginPath)}`} variant="primary">
          Đăng nhập
        </ButtonLink>
      </>
    );
  }
  return (
    <p className="reg-note">
      {tournament.status === 'ongoing' ? 'Giải đang đấu.' : 'Giải đã kết thúc.'}
    </p>
  );
}

function RegisterForm({
  tournament,
  busy,
  onSubmit,
  onError,
}: {
  tournament: Tournament;
  busy: boolean;
  onSubmit: (input: RegisterEntryInput) => void;
  onError: (message: string | null) => void;
}) {
  const [asTeam, setAsTeam] = useState(false);
  const [teamName, setTeamName] = useState('');
  const [members, setMembers] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!asTeam) return onSubmit({});
    const name = teamName.trim();
    const list = members
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    if (!name) return onError('Nhập tên đội.');
    if (list.length > MAX_TEAM_MEMBERS) {
      return onError(`Đội có tối đa ${MAX_TEAM_MEMBERS} thành viên.`);
    }
    onSubmit({ teamName: name, teamMembers: list.length > 0 ? list : undefined });
  }

  return (
    <form className="reg-form" onSubmit={submit}>
      <CheckboxField
        label="Đăng ký theo đội"
        checked={asTeam}
        onChange={(event) => setAsTeam(event.target.checked)}
        disabled={busy}
      />
      {asTeam && (
        <>
          <TextField
            label="Tên đội"
            value={teamName}
            maxLength={64}
            onChange={(event) => setTeamName(event.target.value)}
            disabled={busy}
            required
          />
          <TextAreaField
            label="Thành viên"
            hint={`Mỗi dòng một người, tối đa ${MAX_TEAM_MEMBERS}. Có thể để trống.`}
            rows={3}
            value={members}
            onChange={(event) => setMembers(event.target.value)}
            disabled={busy}
          />
        </>
      )}
      <Button type="submit" variant="primary" loading={busy}>
        Đăng ký
      </Button>
      <p className="reg-hint">
        {tournament.requireApproval
          ? 'Ban tổ chức sẽ duyệt lượt đăng ký của bạn.'
          : 'Đăng ký xong là có tên trong giải.'}
      </p>
    </form>
  );
}

function MyEntryPanel({
  tournament,
  entry,
  busy,
  confirmingWithdraw,
  onCheckIn,
  onAskWithdraw,
  onCancelWithdraw,
  onWithdraw,
}: {
  tournament: Tournament;
  entry: EntryView;
  busy: boolean;
  confirmingWithdraw: boolean;
  onCheckIn: () => void;
  onAskWithdraw: () => void;
  onCancelWithdraw: () => void;
  onWithdraw: () => void;
}) {
  const { status } = tournament;
  const started = status === 'ongoing' || status === 'finished';
  const canWithdraw = !started && entry.status !== 'rejected';

  return (
    <div className="reg-mine">
      <div className="reg-mine-head">
        <span>Lượt đăng ký của bạn</span>
        <Badge tone={entryStatusTone[entry.status]}>{entryStatusLabel[entry.status]}</Badge>
      </div>
      {entry.teamName && (
        <p className="reg-team">
          Đội <strong>{entry.teamName}</strong>
          {entry.teamMembers && entry.teamMembers.length > 0 && `: ${entry.teamMembers.join(', ')}`}
        </p>
      )}

      <EntryMessage tournament={tournament} entry={entry} />

      {status === 'check_in' && entry.status === 'approved' && !entry.checkedIn && (
        <Button variant="primary" loading={busy} onClick={onCheckIn}>
          Check-in
        </Button>
      )}

      {canWithdraw &&
        (confirmingWithdraw ? (
          <Alert tone="warning" title="Hủy đăng ký?">
            <div className="reg-confirm">
              <p>
                Bạn sẽ mất chỗ trong giải.{' '}
                {status === 'check_in'
                  ? 'Giải đã hết hạn đăng ký nên không đăng ký lại được.'
                  : `Muốn tham gia lại thì phải đăng ký lại${tournament.requireApproval ? ' và chờ duyệt' : ''}.`}
              </p>
              <div className="row">
                <Button variant="danger" size="sm" loading={busy} onClick={onWithdraw}>
                  Hủy đăng ký
                </Button>
                <Button variant="ghost" size="sm" disabled={busy} onClick={onCancelWithdraw}>
                  Thôi
                </Button>
              </div>
            </div>
          </Alert>
        ) : (
          <Button variant="ghost" size="sm" disabled={busy} onClick={onAskWithdraw}>
            Hủy đăng ký
          </Button>
        ))}
    </div>
  );
}

/** Câu giải thích lượt đăng ký đang ở đâu và người chơi cần làm gì tiếp. */
function EntryMessage({ tournament, entry }: { tournament: Tournament; entry: EntryView }) {
  const { status } = tournament;
  if (entry.status === 'rejected') {
    return <p className="reg-note">Ban tổ chức đã loại lượt đăng ký của bạn.</p>;
  }
  if (entry.status === 'pending') {
    return (
      <p className="reg-note">
        {status === 'ongoing' || status === 'finished'
          ? 'Lượt đăng ký chưa được duyệt trước khi giải bắt đầu.'
          : 'Đang chờ ban tổ chức duyệt.'}
      </p>
    );
  }
  switch (status) {
    case 'registration':
      return (
        <p className="reg-note">
          Bạn đã có tên trong giải. Khi ban tổ chức mở check-in, quay lại đây bấm Check-in
          {tournament.checkInStartsAt
            ? ` (dự kiến ${formatDateTime(tournament.checkInStartsAt)})`
            : ''}
          .
        </p>
      );
    case 'check_in':
      return entry.checkedIn ? (
        <p className="reg-note">
          <Badge tone="success">Đã check-in</Badge>{' '}
          <span className="reg-time">{formatDateTime(entry.checkedInAt)}</span>
        </p>
      ) : (
        <p className="reg-note">
          Bấm Check-in để xác nhận tham gia. Chưa check-in thì không có tên trong nhánh khi giải bắt
          đầu.
        </p>
      );
    case 'ongoing':
    case 'finished':
      return (
        <p className="reg-note">
          {!entry.checkedIn
            ? 'Bạn không check-in nên không có tên trong nhánh đấu.'
            : status === 'ongoing'
              ? 'Bạn đang thi đấu ở giải này.'
              : 'Bạn đã thi đấu ở giải này.'}
        </p>
      );
    default:
      return null;
  }
}
