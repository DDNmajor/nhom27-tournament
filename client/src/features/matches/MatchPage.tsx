import { useEffect, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api, json } from '../../api/client';
import type { BracketPlayer, MatchDetail, MatchScoreInput } from '../../api/types';
import {
  Alert,
  Badge,
  Button,
  ButtonLink,
  Card,
  EmptyState,
  Loading,
  PageHeader,
  TextField,
} from '../../components/ui';
import { bestOfLabel, formatDateTime, matchStatusLabel, matchStatusTone } from '../../lib/labels';
import { RealtimeEvent } from '../../lib/realtime-events';
import { useTournamentRoom } from '../../lib/socket';
import { useApi } from '../../lib/useApi';
import { canManage, useAuth } from '../auth/AuthContext';
import { isValidScore, matchRoundLabel, parseScoreInput, scoreHint } from './score';
import './MatchPage.css';

// Owner: Hòa (việc #16).

function PlayerBox({
  player,
  score,
  isWinner,
  isBye,
  isMe,
}: {
  player: BracketPlayer | null;
  score: number | null;
  isWinner: boolean;
  isBye: boolean;
  isMe: boolean;
}) {
  return (
    <div className="mp-player" data-winner={isWinner} data-me={isMe}>
      <div className="mp-player-info">
        {player ? (
          <Link to={`/users/${player.userId}`} className="mp-player-name">
            {player.displayName}
          </Link>
        ) : (
          <span className="mp-player-name muted">{isBye ? 'BYE' : 'Chờ người chơi'}</span>
        )}
        <span className="mp-player-meta">
          {player
            ? `${player.seed != null ? `Hạt giống #${player.seed}` : 'Chưa xếp hạt giống'}${isMe ? ' · Bạn' : ''}`
            : 'Chưa xác định'}
        </span>
      </div>
      <span className="mp-player-score">{score ?? '-'}</span>
    </div>
  );
}

export default function MatchPage() {
  const { id } = useParams();
  const matchId = id && /^\d+$/.test(id) && Number(id) > 0 ? Number(id) : null;
  const { user } = useAuth();
  const {
    data: match,
    error,
    loading,
    reload,
    setData,
  } = useApi<MatchDetail>(matchId ? `/matches/${matchId}` : null);

  const [reportScore1, setReportScore1] = useState('');
  const [reportScore2, setReportScore2] = useState('');
  const [resolveScore1, setResolveScore1] = useState('');
  const [resolveScore2, setResolveScore2] = useState('');
  const [pendingResolve, setPendingResolve] = useState<MatchScoreInput | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitDone, setSubmitDone] = useState<string | null>(null);

  useTournamentRoom(match?.tournamentId, {
    [RealtimeEvent.MatchUpdated]: (payload) => {
      if (payload.matchId === match?.id) reload();
    },
    [RealtimeEvent.TournamentUpdated]: reload,
  });

  useEffect(() => {
    setSubmitError(null);
    setSubmitDone(null);
    setPendingResolve(null);
    setReportScore1('');
    setReportScore2('');
    setResolveScore1('');
    setResolveScore2('');
  }, [matchId]);

  useEffect(() => {
    if (!match) return;
    setResolveScore1(match.score1 != null ? String(match.score1) : '');
    setResolveScore2(match.score2 != null ? String(match.score2) : '');
    setPendingResolve(null);
  }, [match?.id, match?.score1, match?.score2]);

  if (!matchId) return <Alert tone="error">Mã trận đấu không hợp lệ.</Alert>;
  if (loading && match?.id !== matchId) return <Loading />;
  if (error) return <Alert tone="error">{error}</Alert>;
  if (!match) return null;

  const isPlayer1 = !!user && match.player1?.userId === user.id;
  const isPlayer2 = !!user && match.player2?.userId === user.id;
  const isParticipant = isPlayer1 || isPlayer2;
  const isOrganizer = canManage(user, { organizerId: match.tournamentOrganizerId });
  const bothReady = !!match.player1 && !!match.player2;
  const myReport = user ? match.reports.find((r) => r.reporterId === user.id) : undefined;
  const otherReport = user ? match.reports.find((r) => r.reporterId !== user.id) : undefined;

  const canPlayerReport =
    isParticipant &&
    match.tournamentStatus === 'ongoing' &&
    bothReady &&
    (match.status === 'ready' || match.status === 'awaiting_confirmation') &&
    !myReport;

  const canOrganizerResolve =
    isOrganizer &&
    match.tournamentStatus === 'ongoing' &&
    bothReady &&
    match.status !== 'completed';

  async function submitScore(endpoint: string, method: 'POST' | 'PATCH', input: MatchScoreInput) {
    if (!match) return;
    setSubmitError(null);
    setSubmitDone(null);

    if (!isValidScore(match.bestOf, input.score1, input.score2)) {
      setSubmitError(
        `Tỉ số ${input.score1}-${input.score2} không hợp lệ. ${scoreHint(match.bestOf)}`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const updated = await api<MatchDetail>(endpoint, {
        method,
        body: json(input),
      });
      setData(updated);
      setPendingResolve(null);
      setSubmitDone(
        method === 'PATCH'
          ? 'Đã ghi kết quả phân xử.'
          : updated.status === 'completed'
            ? 'Hai bên báo khớp tỉ số, trận đã hoàn tất.'
            : updated.status === 'disputed'
              ? 'Tỉ số lệch với đối thủ, trận đã chuyển sang tranh chấp.'
              : 'Đã gửi tỉ số, đang chờ đối thủ xác nhận.',
      );
    } catch (e) {
      setSubmitError((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  }

  function askOrganizerConfirm(input: MatchScoreInput) {
    if (!match) return;
    setSubmitError(null);
    setSubmitDone(null);
    if (!isValidScore(match.bestOf, input.score1, input.score2)) {
      setSubmitError(
        `Tỉ số ${input.score1}-${input.score2} không hợp lệ. ${scoreHint(match.bestOf)}`,
      );
      return;
    }
    setPendingResolve(input);
  }

  function handleFormSubmit(e: FormEvent, mode: 'report' | 'resolve') {
    e.preventDefault();
    if (!match) return;
    const raw1 = mode === 'report' ? reportScore1 : resolveScore1;
    const raw2 = mode === 'report' ? reportScore2 : resolveScore2;
    const s1 = parseScoreInput(raw1);
    const s2 = parseScoreInput(raw2);
    if (s1 === null || s2 === null) {
      setSubmitError('Vui lòng nhập đầy đủ số ván thắng (số nguyên không âm) cho cả hai bên.');
      return;
    }
    const input: MatchScoreInput = { score1: s1, score2: s2 };
    if (mode === 'report') {
      void submitScore(`/matches/${match.id}/reports`, 'POST', input);
    } else {
      askOrganizerConfirm(input);
    }
  }

  const maxScore = Math.ceil(match.bestOf / 2);
  const p1Name = match.player1?.displayName ?? 'Ô 1';
  const p2Name = match.player2?.displayName ?? 'Ô 2';

  return (
    <section className="stack">
      <PageHeader
        title={`Trận #${match.id}`}
        subtitle={
          <>
            <Link to={`/tournaments/${match.tournamentId}`}>{match.tournamentName}</Link>
            <span>·</span>
            <span>{matchRoundLabel(match.round, match.rounds)}</span>
            <Badge>{bestOfLabel(match.bestOf)}</Badge>
            <Badge tone={matchStatusTone[match.status]}>
              {match.isBye ? 'Bye' : matchStatusLabel[match.status]}
            </Badge>
          </>
        }
        actions={
          <>
            <ButtonLink to={`/tournaments/${match.tournamentId}/bracket`}>Xem nhánh đấu</ButtonLink>
            {match.status === 'completed' && match.nextMatchId && (
              <ButtonLink to={`/matches/${match.nextMatchId}`}>
                Trận tiếp theo (#{match.nextMatchId})
              </ButtonLink>
            )}
            {isOrganizer && (
              <ButtonLink
                to={`/tournaments/${match.tournamentId}/manage/matches`}
                variant="primary"
              >
                Quản lý trận
              </ButtonLink>
            )}
          </>
        }
      />

      <Card title="Tỉ số trận đấu">
        <div className="mp-players">
          <PlayerBox
            player={match.player1}
            score={match.score1}
            isWinner={!!match.player1 && match.winnerEntryId === match.player1.entryId}
            isBye={match.isBye}
            isMe={isPlayer1}
          />
          <span className="mp-vs">VS</span>
          <PlayerBox
            player={match.player2}
            score={match.score2}
            isWinner={!!match.player2 && match.winnerEntryId === match.player2.entryId}
            isBye={match.isBye}
            isMe={isPlayer2}
          />
        </div>
      </Card>

      {match.status === 'pending' && (
        <Alert tone="info">Trận đấu đang chờ đủ hai người chơi từ vòng trước.</Alert>
      )}
      {!user &&
        match.tournamentStatus === 'ongoing' &&
        (match.status === 'ready' || match.status === 'awaiting_confirmation') && (
          <Alert tone="info">
            Nếu bạn là người chơi trong trận này, hãy <Link to="/login">đăng nhập</Link> để báo tỉ
            số.
          </Alert>
        )}
      {match.status === 'disputed' && (
        <Alert tone="error" title="Trận đấu đang tranh chấp">
          Hai người chơi đã báo tỉ số khác nhau. Ban tổ chức sẽ kiểm tra và phân xử kết quả.
        </Alert>
      )}
      {match.status === 'awaiting_confirmation' && myReport && (
        <Alert tone="info">
          Bạn đã báo tỉ số {myReport.score1}-{myReport.score2}. Đang chờ đối thủ xác nhận.
        </Alert>
      )}
      {match.status === 'completed' && (
        <Alert tone="success">
          {match.isBye
            ? 'Trận bye: người chơi tự động đi tiếp.'
            : `Trận đã kết thúc với tỉ số ${match.score1}-${match.score2}.`}
        </Alert>
      )}

      {submitError && <Alert tone="error">{submitError}</Alert>}
      {submitDone && <Alert tone="success">{submitDone}</Alert>}

      {canPlayerReport && (
        <Card title="Báo tỉ số">
          <div className="mp-form">
            {otherReport && (
              <div className="row">
                <span>
                  {otherReport.reporterName} đã báo{' '}
                  <strong>
                    {otherReport.score1}-{otherReport.score2}
                  </strong>
                  .
                </span>
                <Button
                  variant="primary"
                  loading={submitting}
                  onClick={() =>
                    void submitScore(`/matches/${match.id}/reports`, 'POST', {
                      score1: otherReport.score1,
                      score2: otherReport.score2,
                    })
                  }
                >
                  Xác nhận tỉ số {otherReport.score1}-{otherReport.score2}
                </Button>
              </div>
            )}

            <form className="mp-form" onSubmit={(e) => handleFormSubmit(e, 'report')}>
              <div className="mp-score-grid">
                <TextField
                  label={`Điểm của ${p1Name}`}
                  type="number"
                  min={0}
                  max={maxScore}
                  placeholder="0"
                  value={reportScore1}
                  onChange={(e) => setReportScore1(e.target.value)}
                  required
                />
                <TextField
                  label={`Điểm của ${p2Name}`}
                  type="number"
                  min={0}
                  max={maxScore}
                  placeholder="0"
                  value={reportScore2}
                  onChange={(e) => setReportScore2(e.target.value)}
                  required
                />
              </div>
              <div className="row">
                <Button type="submit" variant="primary" loading={submitting}>
                  Gửi tỉ số
                </Button>
                <span className="muted">{scoreHint(match.bestOf)}</span>
              </div>
            </form>
          </div>
        </Card>
      )}

      {canOrganizerResolve && (
        <Card
          title={match.status === 'disputed' ? 'Ban tổ chức phân xử' : 'Ban tổ chức nhập tỉ số'}
        >
          <div className="mp-form">
            {match.reports.length > 0 && (
              <div className="row">
                <span className="muted">Chọn nhanh báo cáo:</span>
                {match.reports.map((r) => (
                  <Button
                    key={r.id}
                    size="sm"
                    variant="secondary"
                    disabled={submitting}
                    onClick={() => askOrganizerConfirm({ score1: r.score1, score2: r.score2 })}
                  >
                    Chọn {r.score1}-{r.score2} ({r.reporterName})
                  </Button>
                ))}
              </div>
            )}

            <form className="mp-form" onSubmit={(e) => handleFormSubmit(e, 'resolve')}>
              <div className="mp-score-grid">
                <TextField
                  label={`Điểm của ${p1Name}`}
                  type="number"
                  min={0}
                  max={maxScore}
                  placeholder="0"
                  value={resolveScore1}
                  onChange={(e) => setResolveScore1(e.target.value)}
                  required
                />
                <TextField
                  label={`Điểm của ${p2Name}`}
                  type="number"
                  min={0}
                  max={maxScore}
                  placeholder="0"
                  value={resolveScore2}
                  onChange={(e) => setResolveScore2(e.target.value)}
                  required
                />
              </div>
              <div className="row">
                <Button type="submit" variant="primary" disabled={submitting}>
                  {match.status === 'disputed' ? 'Chốt kết quả phân xử' : 'Lưu kết quả trận'}
                </Button>
                <span className="muted">{scoreHint(match.bestOf)}</span>
              </div>
            </form>

            {pendingResolve && (
              <Alert tone="warning" title="Xác nhận kết quả">
                <div className="row">
                  <span>
                    Chốt tỉ số{' '}
                    <strong>
                      {p1Name} {pendingResolve.score1} - {pendingResolve.score2} {p2Name}
                    </strong>
                    ? Người thắng sẽ đi tiếp vào nhánh và không hoàn tác được.
                  </span>
                  <Button
                    size="sm"
                    variant="primary"
                    loading={submitting}
                    onClick={() =>
                      void submitScore(`/matches/${match.id}/resolve`, 'PATCH', pendingResolve)
                    }
                  >
                    Xác nhận chốt
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    disabled={submitting}
                    onClick={() => setPendingResolve(null)}
                  >
                    Hủy
                  </Button>
                </div>
              </Alert>
            )}
          </div>
        </Card>
      )}

      <Card title="Lịch sử báo tỉ số">
        {match.reports.length === 0 ? (
          <EmptyState title="Chưa có báo cáo tỉ số">
            Hai người chơi tự báo tỉ số sau khi kết thúc trận đấu.
          </EmptyState>
        ) : (
          <div className="mp-reports">
            {match.reports.map((r) => (
              <div className="mp-report-item" key={r.id}>
                <span>
                  <strong>{r.reporterName}</strong>
                  {r.reporterSlot && <span className="muted"> (Ô {r.reporterSlot})</span>}
                </span>
                <span className="mp-report-score">
                  {p1Name} {r.score1} - {r.score2} {p2Name}
                </span>
                <span className="muted">{formatDateTime(r.createdAt)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </section>
  );
}
