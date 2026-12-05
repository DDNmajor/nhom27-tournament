// Owner: Khánh (tuần 1 – vẽ nhánh đấu với dữ liệu giả, tuần 2 – nối API + realtime).
// Gợi ý: dùng useTournamentRoom(tournamentId, ...) trong ../../lib/socket để nhận 'match.updated'.
export default function BracketView({ tournamentId }: { tournamentId: number }) {
  return (
    <div className="muted" data-tournament={tournamentId}>
      TODO: nhánh đấu
    </div>
  );
}
