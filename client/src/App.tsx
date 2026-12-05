import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import HomePage from './pages/HomePage';
import NotFoundPage from './pages/NotFoundPage';
import LoginPage from './features/auth/LoginPage';
import TournamentListPage from './features/tournaments/TournamentListPage';
import TournamentDetailPage from './features/tournaments/TournamentDetailPage';

// Mỗi khối chức năng nằm trong src/features/<khối>. Thêm route mới ở đây.
export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<HomePage />} />
        <Route path="login" element={<LoginPage />} />
        <Route path="tournaments" element={<TournamentListPage />} />
        <Route path="tournaments/:id" element={<TournamentDetailPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
