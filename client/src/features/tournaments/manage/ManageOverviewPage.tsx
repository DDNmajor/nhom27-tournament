import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ApiError, api, json } from '../../../api/client';
import type {
  Tournament,
  UpdateTournamentInput,
  UpdateTournamentStatusInput,
} from '../../../api/types';
import { Alert, Badge, Button, Card } from '../../../components/ui';
import { formatDateTime, tournamentStatusLabel, tournamentStatusTone } from '../../../lib/labels';
import { useTournament } from '../TournamentLayout';
import { TournamentForm } from './TournamentForm';
import './ManageOverviewPage.css';

// Owner: Lợi (việc #9, #10). Tab Thiết lập: chuyển trạng thái, bắt đầu giải, xóa bản nháp, sửa
// thông tin giải. Server kiểm tra lại mọi luật (docs/tournaments.md); trang chỉ hiện đúng nút.

type ActionKey = 'registration' | 'check_in' | 'start' | 'finished' | 'delete';

interface StatusAction {
  key: ActionKey;
  label: string;
  variant: 'primary' | 'danger';
  question: string;
  /** Hậu quả, hiện lúc hỏi lại. Mọi bước ở đây đều không quay lại được. */
  consequence: string;
  /** Câu báo khi xong. Xóa thì không có: xong là rời trang. */
  done?: string;
}

/** Trạng thái hiện tại nghĩa là gì và ban tổ chức làm gì tiếp. */
function statusHint(t: Tournament): string {
  const planned = (iso: string | null) => (iso ? ` (theo lịch: ${formatDateTime(iso)})` : '');
  switch (t.status) {
    case 'draft':
      return 'Chỉ ban tổ chức thấy giải này. Mở đăng ký khi đã sẵn sàng để giải hiện công khai.';
    case 'registration':
      return `Người chơi đang đăng ký. Mở check-in khi muốn chốt danh sách${planned(t.checkInStartsAt)}.`;
    case 'check_in':
      return `Người chơi đã được duyệt đang check-in. Bắt đầu giải khi tới giờ đấu${planned(t.startsAt)}.`;
    case 'ongoing':
      return 'Giải đang đấu. Kết thúc giải khi các trận đã đấu xong.';
    case 'finished':
      return 'Giải đã kết thúc.';
  }
}

/** Nút của từng trạng thái, theo đúng các bước server cho đi. */
function actionsFor(t: Tournament): StatusAction[] {
  switch (t.status) {
    case 'draft':
      return [
        {
          key: 'registration',
          label: 'Mở đăng ký',
          variant: 'primary',
          question: 'Mở đăng ký?',
          consequence:
            'Giải sẽ hiện công khai và người chơi đăng ký được. Sau bước này không quay lại bản nháp và không xóa giải được nữa.',
          done: 'Đã mở đăng ký.',
        },
        {
          key: 'delete',
          label: 'Xóa giải',
          variant: 'danger',
          question: `Xóa giải "${t.name}"?`,
          consequence: 'Giải bị xóa hẳn, không khôi phục được.',
        },
      ];
    case 'registration':
      return [
        {
          key: 'check_in',
          label: 'Mở check-in',
          variant: 'primary',
          question: 'Mở check-in?',
          consequence:
            'Người chơi không đăng ký thêm được nữa, người đã được duyệt bắt đầu check-in. Không quay lại bước đăng ký được.',
          done: 'Đã mở check-in.',
        },
      ];
    case 'check_in':
      return [
        {
          key: 'start',
          label: 'Bắt đầu giải',
          variant: 'primary',
          question: 'Bắt đầu giải?',
          consequence:
            'Nhánh đấu được sinh từ những người đã duyệt và đã check-in, rồi giải chuyển sang "Đang đấu". Sau bước này không đổi được thể thức, số ván và số người tối đa.',
          done: 'Đã bắt đầu giải.',
        },
      ];
    case 'ongoing':
      return [
        {
          key: 'finished',
          label: 'Kết thúc giải',
          variant: 'primary',
          question: 'Kết thúc giải?',
          consequence: 'Giải chuyển sang "Đã kết thúc" và không quay lại được.',
          done: 'Đã kết thúc giải.',
        },
      ];
    case 'finished':
      return [];
  }
}

function runAction(t: Tournament, key: ActionKey): Promise<unknown> {
  const path = `/tournaments/${t.id}`;
  if (key === 'delete') return api(path, { method: 'DELETE' });
  // API của Dũng (việc #15): sinh nhánh rồi tự chuyển giải sang "Đang đấu". Lợi không tự đổi bước này.
  if (key === 'start') return api(`${path}/bracket`, { method: 'POST' });
  const body: UpdateTournamentStatusInput = { status: key };
  return api(`${path}/status`, { method: 'PATCH', body: json(body) });
}

/** Server chưa có route này: Nest trả 404 "Cannot POST ...". */
function isMissingRoute(err: unknown): boolean {
  return err instanceof ApiError && err.status === 404 && err.message.startsWith('Cannot ');
}

/** /tournaments/:id/manage. ManageLayout đã chặn người không phải ban tổ chức. */
export default function ManageOverviewPage() {
  const { tournament, reload } = useTournament();
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState<ActionKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const actions = actionsFor(tournament);
  // Tìm lại theo trạng thái mới nhất: giải có thể vừa đổi trạng thái (realtime) trong lúc đang hỏi.
  const pending = actions.find((action) => action.key === confirming);
  const started = tournament.status === 'ongoing' || tournament.status === 'finished';

  function ask(key: ActionKey) {
    setConfirming(key);
    setError(null);
    setDone(null);
  }

  async function proceed(action: StatusAction) {
    setBusy(true);
    try {
      await runAction(tournament, action.key);
    } catch (err) {
      setError(
        action.key === 'start' && isMissingRoute(err)
          ? 'Chưa bắt đầu được: server chưa có API sinh nhánh (việc #15 của Dũng).'
          : (err as Error).message,
      );
      setConfirming(null);
      setBusy(false);
      return;
    }
    if (action.key === 'delete') {
      navigate('/me/tournaments', { replace: true });
      return;
    }
    setConfirming(null);
    setBusy(false);
    setDone(action.done ?? null);
    reload();
  }

  async function save(input: UpdateTournamentInput) {
    await api<Tournament>(`/tournaments/${tournament.id}`, { method: 'PATCH', body: json(input) });
    reload();
  }

  return (
    <div className="manage-overview">
      <Card
        title="Trạng thái giải"
        actions={
          <Badge tone={tournamentStatusTone[tournament.status]}>
            {tournamentStatusLabel[tournament.status]}
          </Badge>
        }
      >
        <div className="manage-status">
          <p>{statusHint(tournament)}</p>
          {actions.length > 0 && (
            <div className="row">
              {actions.map((action) => (
                <Button
                  key={action.key}
                  variant={action.variant}
                  disabled={busy}
                  onClick={() => ask(action.key)}
                >
                  {action.label}
                </Button>
              ))}
            </div>
          )}
          {pending && (
            <Alert tone="warning" title={pending.question}>
              <div className="manage-confirm">
                <p>{pending.consequence}</p>
                <div className="row">
                  <Button variant={pending.variant} loading={busy} onClick={() => proceed(pending)}>
                    {pending.label}
                  </Button>
                  <Button variant="ghost" disabled={busy} onClick={() => setConfirming(null)}>
                    Thôi
                  </Button>
                </div>
              </div>
            </Alert>
          )}
          {error && <Alert tone="error">{error}</Alert>}
          {done && <Alert tone="success">{done}</Alert>}
        </div>
      </Card>

      <TournamentForm
        // Giải vừa bắt đầu thì dựng lại form từ dữ liệu mới, để các ô bị khóa hiện đúng giá trị đã lưu.
        key={started ? 'started' : 'open'}
        initial={tournament}
        submitLabel="Lưu thay đổi"
        savedMessage="Đã lưu thay đổi."
        lockStructure={started}
        onSubmit={save}
      />
    </div>
  );
}
