import { useEffect } from 'react';
import { Navigate, Outlet } from 'react-router';
import { useSession } from '../../hooks/useSession';

/** Only signed-in admins get past this route; the session is read once from GET /me. */
export function ProtectedRoute() {
  const { status, hydrate } = useSession();
  useEffect(() => {
    if (status === 'loading') hydrate();
  }, [status, hydrate]);

  if (status === 'loading') {
    return (
      <p role="status" className="p-8 text-on-surface-variant">
        Cargando…
      </p>
    );
  }
  if (status !== 'signedIn') return <Navigate to="/login" replace />;
  return <Outlet />;
}
