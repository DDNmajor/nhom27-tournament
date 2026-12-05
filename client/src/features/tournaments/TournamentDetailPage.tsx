import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../../api/client';
import type { Tournament } from '../../api/types';
import BracketView from '../bracket/BracketView';

// Owner: Lợi (trang giải công khai). Nhánh đấu: Khánh (BracketView).
export default function TournamentDetailPage() {
  const { id } = useParams();
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api<Tournament>(`/tournaments/${id}`)
      .then(setTournament)
      .catch((e: Error) => setError(e.message));
  }, [id]);

  if (error) return <p>Lỗi: {error}</p>;
  if (!tournament) return <p className="muted">Đang tải…</p>;

  return (
    <section>
      <h1>{tournament.name}</h1>
      <p className="muted">
        {tournament.game} · {tournament.format} · tối đa {tournament.maxParticipants} người
      </p>
      {tournament.description && <p>{tournament.description}</p>}
      <BracketView tournamentId={tournament.id} />
    </section>
  );
}
