import { Navigate, createBrowserRouter } from 'react-router';
import { AdminLayout } from './components/layout/AdminLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import ComingSoonPage from './pages/ComingSoonPage';
import LoginPage from './pages/LoginPage';
import MonitorPage from './pages/MonitorPage';

// Pages for the later user stories replace ComingSoonPage as they are built.
const upcoming = [
  'camiones',
  'choferes',
  'colonias',
  'rutas',
  'horarios',
  'usuarios',
  'ayuda',
  'auditoria',
  'configuracion',
];

export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          { index: true, element: <MonitorPage /> },
          ...upcoming.map((path) => ({ path, element: <ComingSoonPage /> })),
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
