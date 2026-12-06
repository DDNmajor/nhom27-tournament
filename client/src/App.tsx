import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import LoginPage from './features/auth/LoginPage';
import RegisterPage from './features/auth/RegisterPage';
import RequireAuth from './features/auth/RequireAuth';
import SettingsPage from './features/auth/SettingsPage';
import BracketPlaygroundPage from './features/bracket/BracketPlaygroundPage';
import BracketTab from './features/bracket/BracketTab';
import UiKitPage from './features/dev/UiKitPage';
import ManageMatchesPage from './features/matches/ManageMatchesPage';
import MatchPage from './features/matches/MatchPage';
import CreateTournamentPage from './features/tournaments/CreateTournamentPage';
import ManageLayout from './features/tournaments/manage/ManageLayout';
import ManageOverviewPage from './features/tournaments/manage/ManageOverviewPage';
import ManageParticipantsPage from './features/tournaments/manage/ManageParticipantsPage';
import OverviewTab from './features/tournaments/tabs/OverviewTab';
import ParticipantsTab from './features/tournaments/tabs/ParticipantsTab';
import ResultsTab from './features/tournaments/tabs/ResultsTab';
import TournamentLayout from './features/tournaments/TournamentLayout';
import TournamentListPage from './features/tournaments/TournamentListPage';
import { MyTournamentsPage, ProfilePage } from './features/users/pages';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';

// ĐÃ KHAI BÁO ĐỦ 16 MÀN HÌNH (xem trang thiết kế). Mỗi người chỉ sửa file màn hình của mình,
// không cần sửa file này, nên ít xung đột khi gộp code. Người làm ghi ở đầu mỗi file.
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="tournaments" element={<TournamentListPage />} />
        <Route path="users/:id" element={<ProfilePage />} />
        <Route path="matches/:id" element={<MatchPage />} />

        <Route path="tournaments/:id" element={<TournamentLayout />}>
          <Route index element={<OverviewTab />} />
          <Route path="participants" element={<ParticipantsTab />} />
          <Route path="bracket" element={<BracketTab />} />
          <Route path="results" element={<ResultsTab />} />
          <Route element={<RequireAuth />}>
            <Route path="manage" element={<ManageLayout />}>
              <Route index element={<ManageOverviewPage />} />
              <Route path="participants" element={<ManageParticipantsPage />} />
              <Route path="matches" element={<ManageMatchesPage />} />
            </Route>
          </Route>
        </Route>

        {/* Cần đăng nhập */}
        <Route element={<RequireAuth />}>
          <Route path="tournaments/new" element={<CreateTournamentPage />} />
          <Route path="me/tournaments" element={<MyTournamentsPage />} />
          <Route path="me/settings" element={<SettingsPage />} />
        </Route>

        {/* Trang thử, chỉ có khi chạy dev */}
        {import.meta.env.DEV && (
          <>
            <Route path="dev/ui" element={<UiKitPage />} />
            <Route path="dev/bracket" element={<BracketPlaygroundPage />} />
          </>
        )}

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
