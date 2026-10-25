import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { MdLocalShipping } from 'react-icons/md';
import { MapView } from '../components/map/MapView';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { useMonitorTrucks } from '../hooks/useMonitorTrucks';
import { api } from '../services/api';
import { timeAgo } from '../utils/format';

const LEGEND = ['on_route', 'no_signal', 'out_of_service'];

/** Re-renders every 30 s so "hace X min" stays true without new events. */
function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

export default function MonitorPage() {
  const { data: trucks = [], isLoading, error } = useMonitorTrucks();
  const { data: routes } = useQuery({
    queryKey: ['admin', 'routes', 'all'],
    queryFn: () => api.get('/admin/routes?pageSize=500'),
  });
  const now = useNow();
  const paths = useMemo(() => routes?.items ?? [], [routes]);

  return (
    <section className="flex h-full flex-col gap-4" aria-labelledby="monitor-title">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 id="monitor-title" className="text-2xl font-bold">
          Monitoreo
        </h1>
        <ul aria-label="Leyenda" className="flex gap-2">
          {LEGEND.map((status) => (
            <li key={status}>
              <Badge status={status} />
            </li>
          ))}
        </ul>
      </div>
      <div className="flex min-h-[600px] flex-1 gap-4">
        <div className="flex-1 overflow-hidden rounded-card bg-surface">
          <MapView trucks={trucks} routes={paths} />
        </div>
        <aside aria-labelledby="monitor-list-title" className="flex w-80 shrink-0 flex-col gap-3">
          <h2 id="monitor-list-title" className="text-lg font-bold">
            Camiones ({trucks.length})
          </h2>
          {isLoading ? (
            <p role="status" className="text-on-surface-variant">
              Cargando…
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="rounded-control bg-danger-container p-3 text-danger">
              {error.message}
            </p>
          ) : null}
          {!isLoading && !error && trucks.length === 0 ? (
            <EmptyState
              icon={MdLocalShipping}
              title="Aún no hay camiones"
              message="Registra un camión en la sección Camiones."
            />
          ) : null}
          <ul className="flex flex-col gap-2 overflow-y-auto">
            {trucks.map((truck) => (
              <li key={truck.id} className="flex flex-col gap-1.5 rounded-card bg-surface p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-lg font-bold">{truck.economicNumber}</span>
                  <Badge status={truck.displayStatus ?? 'idle'} />
                </div>
                <span className="text-on-surface-variant">
                  {truck.route ? truck.route.name : 'Sin ruta asignada'}
                  {truck.driver ? ` · ${truck.driver.fullName}` : ''}
                </span>
                <span className="text-sm text-on-surface-variant">
                  Última señal: {timeAgo(truck.position?.receivedAt, now)}
                </span>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </section>
  );
}
