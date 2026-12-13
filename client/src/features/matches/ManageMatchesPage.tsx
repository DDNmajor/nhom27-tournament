import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { api, json } from '../../api/client';
import type {
  MatchDetail,
  MatchScoreInput,
  MatchStatus,
  TournamentMatchesResponse,
} from '../../api/types';
import { Alert, Badge, Button, EmptyState, Loading, TextField } from '../../components/ui';
import { bestOfLabel, matchStatusLabel, matchStatusTone } from '../../lib/labels';
import { RealtimeEvent } from '../../lib/realtime-events';
import { useTournamentRoom } from '../../lib/socket';
import { useApi } from '../../lib/useApi';
import { useTournament } from '../tournaments/TournamentLayout';
import { isValidScore, matchRoundLabel, parseScoreInput, scoreHint } from './score';
import './ManageMatchesPage.css';

// Owner: Hòa (việc #16). Nằm trong khu quản lý (/tournaments/:id/manage/matches).

type StatusFilter = 'all' | MatchStatus;

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'Tất cả' },
  { value: 'disputed', label: 'Tranh chấp' },
  { value: 'awaiting_confirmation', label: 'Chờ xác nhận' },
  { value: 'ready', label: 'Sẵn sàng' },
  { value: 'pending', label: 'Chờ người chơi' },
  { value: 'completed', label: 'Đã xong' },
];

export default function ManageMatchesPage() {
  const { tournament } = useTournament();
  const { data, error, loading, reload } = useApi<TournamentMatchesResponse>(
    `/tournaments/${tournament.id}/matches`,
  );

  const [filter, setFilter] = useState<StatusFilter>('all');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [score1, setScore1] = useState('');
  const [score2, setScore2] = useState('');
  const [confirming, setConfirming] = useState<{ matchId: number; input: MatchScoreInput } | null>(
    null,
  );
  const [savingId, setSavingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  useTournamentRoom(tournament.id, {
    [RealtimeEvent.BracketUpdated]: reload,
    [RealtimeEvent.MatchUpdated]: reload,
  });

  if (loading && !data) return <Loading />;
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!data) return null;

  const matches = data.items;
  if (matches.length === 0) {
    return (
      <EmptyState title="Chưa có trận đấu nào">
        Các trận sẽ xuất hiện sau khi ban tổ chức bắt đầu giải và sinh nhánh đấu.
      </EmptyState>
    );
  }

  const counts = new Map<StatusFilter, number>([['all', matches.length]]);
  for (const m of matches) counts.set(m.status, (counts.get(m.status) ?? 0) + 1);
  const visible = filter === 'all' ? matches : matches.filter((m) => m.status === filter);

  function openEditor(m: MatchDetail) {
    setEditingId(m.id);
    setScore1(m.score1 != null ? String(m.score1) : '');
    setScore2(m.score2 != null ? String(m.score2) : '');
    setConfirming(null);
    setActionError(null);
  }

  function askConfirm(m: MatchDetail, input: MatchScoreInput) {
    setActionError(null);
    setActionSuccess(null);

    if (!isValidScore(m.bestOf, input.score1, input.score2)) {
      setActionError(
        `Trận #${m.id}: tỉ số ${input.score1}-${input.score2} không hợp lệ. ${scoreHint(m.bestOf)}`,
      );
      return;
    }
    setConfirming({ matchId: m.id, input });
  }

  async function resolveMatch(m: MatchDetail, input: MatchScoreInput) {
    setActionError(null);
    setActionSuccess(null);
    setSavingId(m.id);
    try {
      await api<MatchDetail>(`/matches/${m.id}/resolve`, {
        method: 'PATCH',
        body: json(input),
      });
      setEditingId(null);
      setConfirming(null);
      setActionSuccess(`Đã cập nhật kết quả trận #${m.id} (${input.score1}-${input.score2}).`);
      reload();
    } catch (e) {
      setActionError((e as Error).message);
    } finally {
      setSavingId(null);
    }
  }

  function handleCustomSubmit(e: FormEvent, m: MatchDetail) {
    e.preventDefault();
    const s1 = parseScoreInput(score1);
    const s2 = parseScoreInput(score2);
    if (s1 === null || s2 === null) {
      setActionError(`Trận #${m.id}: vui lòng nhập số nguyên không âm cho cả hai bên.`);
      return;
    }
    askConfirm(m, { score1: s1, score2: s2 });
  }

  return (
    <section className="stack">
      <div className="row">
        {FILTERS.map((f) => {
          const n = counts.get(f.value) ?? 0;
          return (
            <Button
              key={f.value}
              size="sm"
              variant={filter === f.value ? 'primary' : 'secondary'}
              onClick={() => setFilter(f.value)}
            >
              {f.label} ({n})
            </Button>
          );
        })}
      </div>

      {actionError && <Alert tone="error">{actionError}</Alert>}
      {actionSuccess && <Alert tone="success">{actionSuccess}</Alert>}

      {visible.length === 0 ? (
        <EmptyState title="Không có trận nào ở trạng thái này" />
      ) : (
        <div className="mm-list">
          {visible.map((m) => {
            const p1Name = m.player1?.displayName ?? (m.isBye ? 'BYE' : 'Chờ người chơi');
            const p2Name = m.player2?.displayName ?? (m.isBye ? 'BYE' : 'Chờ người chơi');
            const canResolve =
              tournament.status === 'ongoing' &&
              !!m.player1 &&
              !!m.player2 &&
              m.status !== 'completed';
            const isSaving = savingId === m.id;
            const pendingConfirm = confirming?.matchId === m.id ? confirming.input : null;
            const uniqueReports = m.reports.filter(
              (r, i, arr) =>
                arr.findIndex((x) => x.score1 === r.score1 && x.score2 === r.score2) === i,
            );

            return (
              <article className="mm-card" key={m.id} data-status={m.status}>
                <div className="mm-top">
                  <div className="row">
                    <strong>#{m.id}</strong>
                    <span className="muted">{matchRoundLabel(m.round, data.rounds)}</span>
                    <Badge>{bestOfLabel(m.bestOf)}</Badge>
                    <Badge tone={matchStatusTone[m.status]}>
                      {m.isBye ? 'Bye' : matchStatusLabel[m.status]}
                    </Badge>
                  </div>
                  <Link to={`/matches/${m.id}`}>Chi tiết trận</Link>
                </div>

                <div className="mm-matchup">
                  <span>{p1Name}</span>
                  <span className="mm-score-pill">
                    {m.score1 ?? '-'} : {m.score2 ?? '-'}
                  </span>
                  <span>{p2Name}</span>
                </div>

                {m.reports.length > 0 && (
                  <div className="mm-reports">
                    {m.reports.map((r) => (
                      <span className="mm-report-chip" key={r.id}>
                        {r.reporterName} báo{' '}
                        <strong>
                          {r.score1}-{r.score2}
                        </strong>
                      </span>
                    ))}
                  </div>
                )}

                {canResolve && (
                  <div className="row">
                    {uniqueReports.map((r) => (
                      <Button
                        key={r.id}
                        size="sm"
                        variant={m.status === 'disputed' ? 'primary' : 'secondary'}
                        disabled={isSaving}
                        onClick={() => askConfirm(m, { score1: r.score1, score2: r.score2 })}
                      >
                        Chọn {r.score1}-{r.score2}
                      </Button>
                    ))}
                    <Button
                      size="sm"
                      variant={editingId === m.id ? 'ghost' : 'secondary'}
                      disabled={isSaving}
                      onClick={() => {
                        if (editingId === m.id) {
                          setEditingId(null);
                          setConfirming(null);
                        } else {
                          openEditor(m);
                        }
                      }}
                    >
                      {editingId === m.id ? 'Đóng' : 'Nhập tỉ số khác'}
                    </Button>
                  </div>
                )}

                {canResolve && editingId === m.id && (
                  <form className="mm-form" onSubmit={(e) => handleCustomSubmit(e, m)}>
                    <TextField
                      label={p1Name}
                      type="number"
                      min={0}
                      max={Math.ceil(m.bestOf / 2)}
                      placeholder="0"
                      value={score1}
                      onChange={(e) => setScore1(e.target.value)}
                      required
                    />
                    <TextField
                      label={p2Name}
                      type="number"
                      min={0}
                      max={Math.ceil(m.bestOf / 2)}
                      placeholder="0"
                      value={score2}
                      onChange={(e) => setScore2(e.target.value)}
                      required
                    />
                    <Button type="submit" size="sm" variant="primary" disabled={isSaving}>
                      Lưu tỉ số
                    </Button>
                  </form>
                )}

                {canResolve && pendingConfirm && (
                  <Alert tone="warning" title="Xác nhận kết quả">
                    <div className="row">
                      <span>
                        Chốt trận #{m.id}:{' '}
                        <strong>
                          {p1Name} {pendingConfirm.score1} - {pendingConfirm.score2} {p2Name}
                        </strong>
                        ?
                      </span>
                      <Button
                        size="sm"
                        variant="primary"
                        loading={isSaving}
                        onClick={() => void resolveMatch(m, pendingConfirm)}
                      >
                        Xác nhận chốt
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={isSaving}
                        onClick={() => setConfirming(null)}
                      >
                        Hủy
                      </Button>
                    </div>
                  </Alert>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
