import { useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, json } from '../../../api/client';
import type {
  EntryListResponse,
  EntryView,
  Tournament,
  UpdateEntryInput,
} from '../../../api/types';
import { Alert, Badge, Button, Card, EmptyState, Loading } from '../../../components/ui';
import { entryStatusLabel, entryStatusTone, formatDateTime } from '../../../lib/labels';
import { RealtimeEvent } from '../../../lib/realtime-events';
import { useTournamentRoom } from '../../../lib/socket';
import { useApi } from '../../../lib/useApi';
import { useTournament } from '../TournamentLayout';
import './ManageParticipantsPage.css';

// Owner: Lợi (việc #14). Tab "Duyệt và check-in" của khu quản lý: duyệt / loại, check-in thay,
// xem ai chưa check-in, xếp hạt giống. Mọi thao tác gọi PATCH /entries/:id; server kiểm tra lại
// mọi luật (docs/entries.md, mục Phần ghi). ManageLayout đã chặn người không phải ban tổ chức.

type Filter = 'all' | 'pending' | 'approved' | 'not_checked_in' | 'rejected';

const isStarted = (t: Tournament) => t.status === 'ongoing' || t.status === 'finished';

function matches(entry: EntryView, filter: Filter): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'not_checked_in':
      return entry.status === 'approved' && !entry.checkedIn;
    default:
      return entry.status === filter;
  }
}

/** Trạng thái giải nghĩa là gì với danh sách người chơi, và ban tổ chức làm gì tiếp. */
function statusHint(t: Tournament, data: EntryListResponse): string {
  const notCheckedIn = data.counts.approved - data.counts.checkedIn;
  switch (t.status) {
    case 'draft':
      return 'Giải còn là bản nháp nên chưa ai đăng ký được. Mở đăng ký ở tab Thiết lập.';
    case 'registration':
      return t.requireApproval
        ? 'Giải cần duyệt: người chơi đăng ký xong ở trạng thái "Chờ duyệt". Duyệt hoặc loại ở bảng dưới.'
        : 'Giải tự duyệt: người chơi đăng ký là có tên luôn. Bạn vẫn loại được người không hợp lệ.';
    case 'check_in':
      return notCheckedIn > 0
        ? `Còn ${notCheckedIn} người đã duyệt chưa check-in. Ai chưa check-in khi bắt đầu giải sẽ không có tên trong nhánh. Bạn có thể check-in thay.`
        : 'Mọi người đã duyệt đều đã check-in. Bắt đầu giải ở tab Thiết lập.';
    case 'ongoing':
    case 'finished':
      return 'Giải đã bắt đầu, danh sách người chơi đã chốt.';
  }
}

/** /tournaments/:id/manage/participants */
export default function ManageParticipantsPage() {
  const { tournament } = useTournament();
  const { data, error, loading, reload } = useApi<EntryListResponse>(
    `/tournaments/${tournament.id}/entries`,
  );
  useTournamentRoom(tournament.id, { [RealtimeEvent.EntriesUpdated]: reload });

  const [filter, setFilter] = useState<Filter>('all');
  const [busyId, setBusyId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (loading && !data) return <Loading />;
  if (error) {
    return (
      <Alert tone="error" title="Không tải được danh sách người chơi">
        {error}
      </Alert>
    );
  }
  if (!data) return null;

  const { counts, maxParticipants } = data;
  const locked = isStarted(tournament);
  const approvedFull = counts.approved >= maxParticipants;
  const notCheckedIn = counts.approved - counts.checkedIn;

  async function update(entry: EntryView, input: UpdateEntryInput) {
    setBusyId(entry.id);
    setActionError(null);
    try {
      await api<EntryView>(`/entries/${entry.id}`, { method: 'PATCH', body: json(input) });
    } catch (err) {
      setActionError(`${entry.player.displayName}: ${(err as Error).message}`);
    } finally {
      setBusyId(null);
      reload();
    }
  }

  const filters: { value: Filter; label: string; show: boolean }[] = [
    { value: 'all', label: `Tất cả (${counts.total})`, show: true },
    { value: 'pending', label: `Chờ duyệt (${counts.pending})`, show: true },
    { value: 'approved', label: `Đã duyệt (${counts.approved})`, show: true },
    {
      value: 'not_checked_in',
      label: `Chưa check-in (${notCheckedIn})`,
      show: tournament.status === 'check_in',
    },
    { value: 'rejected', label: `Bị loại (${counts.rejected})`, show: true },
  ];
  // Bộ lọc đang chọn không còn hiện (ví dụ giải vừa qua bước check-in) thì quay về "Tất cả".
  const activeFilter = filters.find((f) => f.value === filter)?.show ? filter : 'all';
  const rows = data.items.filter((entry) => matches(entry, activeFilter));

  return (
    <div className="manage-participants">
      <Card title="Tình hình đăng ký">
        <div className="mpart-summary">
          <dl className="mpart-stats">
            <div>
              <dt>Đã duyệt</dt>
              <dd>
                {counts.approved} / {maxParticipants}
              </dd>
            </div>
            <div>
              <dt>Chờ duyệt</dt>
              <dd>{counts.pending}</dd>
            </div>
            <div>
              <dt>Đã check-in</dt>
              <dd>
                {counts.checkedIn} / {counts.approved}
              </dd>
            </div>
            <div>
              <dt>Bị loại</dt>
              <dd>{counts.rejected}</dd>
            </div>
          </dl>
          <p>{statusHint(tournament, data)}</p>
          {!locked && approvedFull && (
            <p className="muted">
              Đã duyệt đủ số người tối đa. Muốn duyệt thêm thì loại bớt người khác hoặc tăng số
              người tối đa ở tab Thiết lập.
            </p>
          )}
        </div>
      </Card>

      <Card title="Lượt đăng ký">
        <div className="mpart-list">
          <div className="row" role="group" aria-label="Lọc lượt đăng ký">
            {filters
              .filter((f) => f.show)
              .map((f) => (
                <Button
                  key={f.value}
                  size="sm"
                  variant={activeFilter === f.value ? 'primary' : 'ghost'}
                  aria-pressed={activeFilter === f.value}
                  onClick={() => setFilter(f.value)}
                >
                  {f.label}
                </Button>
              ))}
          </div>
          {!locked && (
            <p className="mpart-hint">
              Hạt giống: 1 là mạnh nhất. Nhập số rồi bấm Enter hoặc bấm ra ngoài để lưu; để trống là
              bỏ hạt giống. Nhập trùng số của người khác thì hai người đổi chỗ cho nhau. Người chưa
              có hạt giống xếp sau, theo thứ tự đăng ký.
            </p>
          )}
          {actionError && <Alert tone="error">{actionError}</Alert>}

          {rows.length === 0 ? (
            <EmptyState
              title={counts.total === 0 ? 'Chưa có ai đăng ký' : 'Không có lượt nào ở mục này'}
            >
              {counts.total === 0 && tournament.status === 'registration'
                ? 'Người chơi đăng ký ở tab Tổng quan của giải.'
                : undefined}
            </EmptyState>
          ) : (
            <div className="mpart-table-wrap">
              <table className="table mpart-table">
                <thead>
                  <tr>
                    <th scope="col">Hạt giống</th>
                    <th scope="col">Người chơi</th>
                    <th scope="col">Đăng ký lúc</th>
                    <th scope="col">Trạng thái</th>
                    <th scope="col">Check-in</th>
                    <th scope="col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((entry) => (
                    <tr key={entry.id}>
                      <td>
                        <SeedInput
                          // Hạt giống đổi (của mình hoặc do đổi chỗ) thì dựng lại ô từ giá trị mới.
                          key={`${entry.id}:${entry.seed}`}
                          entry={entry}
                          max={maxParticipants}
                          disabled={locked || entry.status === 'rejected' || busyId === entry.id}
                          onSave={(seed) => update(entry, { seed })}
                          onInvalid={() =>
                            setActionError(
                              `Hạt giống phải là số nguyên từ 1 đến ${maxParticipants}.`,
                            )
                          }
                        />
                      </td>
                      <td>
                        <PlayerCell entry={entry} />
                      </td>
                      <td className="mpart-time">{formatDateTime(entry.createdAt)}</td>
                      <td>
                        <Badge tone={entryStatusTone[entry.status]}>
                          {entryStatusLabel[entry.status]}
                        </Badge>
                      </td>
                      <td>
                        <CheckInCell tournament={tournament} entry={entry} />
                      </td>
                      <td>
                        {!locked && (
                          <RowActions
                            tournament={tournament}
                            entry={entry}
                            busy={busyId === entry.id}
                            approvedFull={approvedFull}
                            onUpdate={(input) => update(entry, input)}
                          />
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}

function PlayerCell({ entry }: { entry: EntryView }) {
  return (
    <div className="mpart-player">
      <Link to={`/users/${entry.player.userId}`}>{entry.player.displayName}</Link>
      {entry.player.mainCharacter && (
        <span className="mpart-sub">{entry.player.mainCharacter}</span>
      )}
      {entry.teamName && (
        <span className="mpart-sub">
          Đội {entry.teamName}
          {entry.teamMembers && entry.teamMembers.length > 0 && `: ${entry.teamMembers.join(', ')}`}
        </span>
      )}
    </div>
  );
}

function CheckInCell({ tournament, entry }: { tournament: Tournament; entry: EntryView }) {
  if (entry.status === 'approved' && entry.checkedIn) {
    return (
      <div className="mpart-player">
        <Badge tone="success">Đã check-in</Badge>
        <span className="mpart-sub">{formatDateTime(entry.checkedInAt)}</span>
      </div>
    );
  }
  if (entry.status === 'approved' && tournament.status === 'check_in') {
    return <Badge tone="warning">Chưa check-in</Badge>;
  }
  if (entry.status === 'approved' && isStarted(tournament)) {
    return <Badge tone="danger">Không check-in</Badge>;
  }
  return <span className="muted">—</span>;
}

function RowActions({
  tournament,
  entry,
  busy,
  approvedFull,
  onUpdate,
}: {
  tournament: Tournament;
  entry: EntryView;
  busy: boolean;
  approvedFull: boolean;
  onUpdate: (input: UpdateEntryInput) => void;
}) {
  const fullHint = approvedFull ? 'Đã duyệt đủ số người tối đa' : undefined;
  return (
    <div className="row mpart-actions">
      {entry.status === 'pending' && (
        <>
          <Button
            size="sm"
            variant="primary"
            loading={busy}
            disabled={approvedFull}
            title={fullHint}
            onClick={() => onUpdate({ status: 'approved' })}
          >
            Duyệt
          </Button>
          <Button
            size="sm"
            variant="danger"
            disabled={busy}
            onClick={() => onUpdate({ status: 'rejected' })}
          >
            Loại
          </Button>
        </>
      )}
      {entry.status === 'approved' && (
        <>
          {tournament.status === 'check_in' &&
            (entry.checkedIn ? (
              <Button
                size="sm"
                variant="ghost"
                loading={busy}
                onClick={() => onUpdate({ checkedIn: false })}
              >
                Hủy check-in
              </Button>
            ) : (
              <Button size="sm" loading={busy} onClick={() => onUpdate({ checkedIn: true })}>
                Check-in thay
              </Button>
            ))}
          <Button
            size="sm"
            variant="danger"
            disabled={busy}
            onClick={() => onUpdate({ status: 'rejected' })}
          >
            Loại
          </Button>
        </>
      )}
      {entry.status === 'rejected' && (
        <Button
          size="sm"
          loading={busy}
          disabled={approvedFull}
          title={fullHint}
          onClick={() => onUpdate({ status: 'approved' })}
        >
          Duyệt lại
        </Button>
      )}
    </div>
  );
}

/** Ô nhập hạt giống: lưu khi bấm Enter hoặc rời ô, chỉ khi giá trị đổi. Trống = bỏ hạt giống. */
function SeedInput({
  entry,
  max,
  disabled,
  onSave,
  onInvalid,
}: {
  entry: EntryView;
  max: number;
  disabled: boolean;
  onSave: (seed: number | null) => void;
  onInvalid: () => void;
}) {
  const initial = entry.seed === null ? '' : String(entry.seed);
  const [value, setValue] = useState(initial);

  function commit() {
    const text = value.trim();
    if (text === initial) return;
    if (text === '') return onSave(null);
    const seed = Number(text);
    if (!Number.isInteger(seed) || seed < 1 || seed > max) {
      setValue(initial);
      return onInvalid();
    }
    onSave(seed);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') event.currentTarget.blur();
    if (event.key === 'Escape') {
      setValue(initial);
      // Đợi React đặt lại giá trị rồi mới rời ô, để commit() không lưu giá trị cũ đang gõ dở.
      const input = event.currentTarget;
      requestAnimationFrame(() => input.blur());
    }
  }

  return (
    <input
      className="input mpart-seed"
      type="number"
      inputMode="numeric"
      min={1}
      max={max}
      value={value}
      placeholder="—"
      disabled={disabled}
      aria-label={`Hạt giống của ${entry.player.displayName}`}
      onChange={(event) => setValue(event.target.value)}
      onBlur={commit}
      onKeyDown={onKeyDown}
    />
  );
}
