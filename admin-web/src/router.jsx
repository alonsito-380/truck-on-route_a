import { Navigate, createBrowserRouter } from 'react-router';
import { AdminLayout } from './components/layout/AdminLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import AuditLogPage from './pages/AuditLogPage';
import ColoniasPage from './pages/ColoniasPage';
import DriversPage from './pages/DriversPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import HelpContentPage from './pages/HelpContentPage';
import LoginPage from './pages/LoginPage';
import MonitorPage from './pages/MonitorPage';
import PrivacyPage from './pages/PrivacyPage';
import RoutesPage from './pages/RoutesPage';
import SchedulesPage from './pages/SchedulesPage';
import SettingsPage from './pages/SettingsPage';
import TrucksPage from './pages/TrucksPage';
import UsersPage from './pages/UsersPage';

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/recuperar', element: <ForgotPasswordPage /> },
  { path: '/privacidad', element: <PrivacyPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { index: true, element: <MonitorPage /> },
          { path: 'camiones', element: <TrucksPage /> },
          { path: 'choferes', element: <DriversPage /> },
          { path: 'colonias', element: <ColoniasPage /> },
          { path: 'rutas', element: <RoutesPage /> },
          { path: 'horarios', element: <SchedulesPage /> },
          { path: 'usuarios', element: <UsersPage /> },
          { path: 'ayuda', element: <HelpContentPage /> },
          { path: 'auditoria', element: <AuditLogPage /> },
          { path: 'configuracion', element: <SettingsPage /> },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
