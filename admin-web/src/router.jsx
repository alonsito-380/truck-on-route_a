import { Navigate, createBrowserRouter } from 'react-router';
import { AdminLayout } from './components/layout/AdminLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import AuditLogPage from './pages/AuditLogPage';
import ColoniasPage from './pages/ColoniasPage';
import ComingSoonPage from './pages/ComingSoonPage';
import DriversPage from './pages/DriversPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import LoginPage from './pages/LoginPage';
import MonitorPage from './pages/MonitorPage';
import RoutesPage from './pages/RoutesPage';
import SchedulesPage from './pages/SchedulesPage';
import TrucksPage from './pages/TrucksPage';

// Pages for the later user stories replace ComingSoonPage as they are built.
const upcoming = ['usuarios', 'ayuda', 'configuracion'];

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/recuperar', element: <ForgotPasswordPage /> },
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
          { path: 'auditoria', element: <AuditLogPage /> },
          ...upcoming.map((path) => ({ path, element: <ComingSoonPage /> })),
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
