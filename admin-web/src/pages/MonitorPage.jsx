import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import {
  MdAltRoute,
  MdLocalShipping,
  MdNotificationsActive,
  MdSearch,
  MdSignalCellularConnectedNoInternet0Bar,
} from 'react-icons/md';
import { MapView } from '../components/map/MapView';
import { DriverReports } from '../components/reports/DriverReports';
import { Badge } from '../components/ui/Badge';
import { EmptyState } from '../components/ui/EmptyState';
import { StatCard } from '../components/ui/StatCard';
import { useMonitorTrucks } from '../hooks/useMonitorTrucks';
import { api } from '../services/api';
import { properName, timeAgo } from '../utils/format';

const LEGEND = ['on_route', 'no_signal', 'out_of_service'];
const FILTERS = [
  { value: '', label: 'Todos' },
  { value: 'on_route', label: 'En ruta' },
  { value: 'no_signal', label: 'Sin señal' },
  { value: 'out_of_service', label: 'Fuera de servicio' },
];

/** Re-renders every 30 s so "hace X min" stays true without new events. */
function useNow(intervalMs = 30000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}

const greeting = (date = new Date()) => {
  const hour = date.getHours();
  if (hour < 12) return 'Buenos días';
  if (hour < 19) return 'Buenas tardes';
  return 'Buenas noches';
};

/**
 * Inicio: indicator cards, the live map as the main element and the truck list with search
 * and status filter. Positions arrive by Socket.IO (useMonitorTrucks).
 */
export default function MonitorPage() {
  const { data: trucks = [], isLoading, error } = useMonitorTrucks();
  const { data: routes } = useQuery({
    queryKey: ['admin', 'routes', 'all'],
    queryFn: () => api.get('/admin/routes?pageSize=500'),
  });
  const summary = useQuery({
    queryKey: ['admin', 'dashboard'],
    queryFn: () => api.get('/admin/dashboard'),
    refetchInterval: 60000,
  });
  const now = useNow();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const paths = useMemo(() => routes?.items ?? [], [routes]);

  // The cards follow the live list, so they change at the same moment as the map.
  const live = useMemo(() => {
    const count = (s) => trucks.filter((t) => t.displayStatus === s).length;
    return { onRoute: count('on_route'), noSignal: count('no_signal') };
  }, [trucks]);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return trucks.filter(
      (t) =>
        (!status || t.displayStatus === status) &&
        (!needle ||
          [t.economicNumber, t.route?.name, t.driver?.fullName].some((v) =>
            v?.toLowerCase().includes(needle),
          )),
    );
  }, [trucks, search, status]);

  const s = summary.data;
  const dateLabel = new Intl.DateTimeFormat('es-MX', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date(now));

  return (
    <section className="flex h-full flex-col gap-5" aria-labelledby="monitor-title">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-bold capitalize text-on-surface-variant">{dateLabel}</p>
          <h1 id="monitor-title" className="text-3xl font-bold">
            {greeting(new Date(now))}
          </h1>
        </div>
        <ul aria-label="Leyenda del mapa" className="flex flex-wrap gap-2">
          {LEGEND.map((item) => (
            <li key={item}>
              <Badge status={item} />
            </li>
          ))}
        </ul>
      </div>

      <DriverReports now={now} />

      <ul aria-label="Indicadores del día" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <li>
          <StatCard
            icon={MdLocalShipping}
            label="Camiones en ruta"
            value={live.onRoute}
            detail={`de ${trucks.length} registrados`}
            tone="primary"
            loading={isLoading}
          />
        </li>
        <li>
          <StatCard
            icon={MdSignalCellularConnectedNoInternet0Bar}
            label="Sin señal"
            value={live.noSignal}
            detail={live.noSignal ? 'Revisa su GPS' : 'Todo en orden'}
            tone={live.noSignal ? 'warning' : 'neutral'}
            loading={isLoading}
          />
        </li>
        <li>
          <StatCard
            icon={MdAltRoute}
            label="Rutas de hoy"
            value={s?.routesToday}
            detail={s ? `${s.activeAssignments} con camión asignado` : null}
            tone="neutral"
            loading={summary.isLoading}
          />
        </li>
        <li>
          <StatCard
            icon={MdNotificationsActive}
            label="Avisos enviados hoy"
            value={s?.noticesToday}
            detail={s ? `${s.citizens} ciudadanos registrados` : null}
            tone="neutral"
            loading={summary.isLoading}
          />
        </li>
      </ul>

      <div className="flex min-h-[560px] flex-1 flex-col gap-4 xl:flex-row">
        <div className="relative min-h-[480px] flex-1 overflow-hidden rounded-card bg-surface shadow-[var(--shadow-card)]">
          <MapView trucks={trucks} routes={paths} className="absolute inset-0" />
        </div>
        <aside
          aria-labelledby="monitor-list-title"
          className="flex w-full shrink-0 flex-col gap-3 rounded-card bg-surface p-4 shadow-[var(--shadow-card)] xl:w-96"
        >
          <div className="flex items-center justify-between">
            <h2 id="monitor-list-title" className="text-lg font-bold">
              Camiones
            </h2>
            <span className="rounded-full bg-surface-variant px-2.5 py-0.5 text-sm font-bold">
              {visible.length}
            </span>
          </div>
          <label className="relative block">
            <span className="sr-only">Buscar camión, ruta o chofer</span>
            <MdSearch
              aria-hidden
              className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-on-surface-variant"
            />
            <input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar camión, ruta o chofer"
              className="min-h-11 w-full rounded-control border border-outline bg-surface pl-10 pr-3"
            />
          </label>
          <div role="group" aria-label="Filtrar por estado" className="flex flex-wrap gap-1.5">
            {FILTERS.map((filter) => (
              <button
                key={filter.value}
                type="button"
                aria-pressed={status === filter.value}
                onClick={() => setStatus(filter.value)}
                className={`min-h-9 rounded-full px-3 text-sm font-bold ${
                  status === filter.value
                    ? 'bg-primary text-on-primary'
                    : 'bg-surface-variant text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {filter.label}
              </button>
            ))}
          </div>
          {error ? (
            <p role="alert" className="rounded-control bg-danger-container p-3 text-danger">
              {error.message}
            </p>
          ) : null}
          {isLoading ? (
            <ul aria-label="Cargando camiones" className="flex flex-col gap-2">
              {[0, 1, 2].map((i) => (
                <li key={i} className="h-20 animate-pulse rounded-control bg-surface-variant" />
              ))}
            </ul>
          ) : null}
          {!isLoading && !error && trucks.length === 0 ? (
            <EmptyState
              icon={MdLocalShipping}
              title="Aún no hay camiones"
              message="Registra un camión y su GPS en la sección Camiones."
            />
          ) : null}
          {!isLoading && trucks.length > 0 && visible.length === 0 ? (
            <p className="p-3 text-center text-on-surface-variant">
              Ningún camión coincide con la búsqueda.
            </p>
          ) : null}
          <ul className="flex flex-col gap-2 overflow-y-auto xl:max-h-[640px]">
            {visible.map((truck) => (
              <li
                key={truck.id}
                className="flex flex-col gap-1.5 rounded-control border border-divider p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-lg font-bold">{truck.economicNumber}</span>
                  <Badge status={truck.displayStatus ?? 'idle'} />
                </div>
                <span className="text-on-surface-variant">
                  {truck.route ? truck.route.name : 'Sin ruta asignada'}
                  {truck.driver ? ` · ${properName(truck.driver.fullName)}` : ''}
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
