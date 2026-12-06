import { Outlet } from 'react-router-dom';
import { Alert, Tabs } from '../../../components/ui';
import { useTournament } from '../TournamentLayout';

// Owner: Dũng. Khu quản lý /tournaments/:id/manage/... chỉ ban tổ chức (hoặc quản trị) thấy.
// Ẩn ở client chỉ để gọn giao diện; server vẫn chặn bằng @ManageTournament().
// Tab "Trận đấu" là của Khánh, file ở features/matches/ManageMatchesPage.tsx.
export default function ManageLayout() {
  const context = useTournament();
  const base = `/tournaments/${context.tournament.id}/manage`;

  if (!context.canManage) {
    return <Alert tone="error">Chỉ ban tổ chức của giải mới vào được trang quản lý.</Alert>;
  }

  return (
    <>
      <Tabs
        items={[
          { to: base, label: 'Thiết lập', end: true },
          { to: `${base}/participants`, label: 'Duyệt và check-in' },
          { to: `${base}/matches`, label: 'Trận đấu' },
        ]}
      />
      <Outlet context={context} />
    </>
  );
}
