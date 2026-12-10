import { useQuery } from '@tanstack/react-query';
import {
  MdAltRoute,
  MdCalendarMonth,
  MdLocalShipping,
  MdPeople,
  MdSave,
  MdWarningAmber,
} from 'react-icons/md';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { PersonAvatar } from '../components/ui/PersonAvatar';
import { useDashboard } from '../hooks/usePanelStats';
import { useDriverWeek } from '../hooks/useDriverWeek';
import { api } from '../services/api';
import { WEEKDAYS, properName } from '../utils/format';

// Compact selects so the seven days fit a 1366 px laptop without horizontal scroll.
const SELECT =
  'min-h-8 w-full min-w-0 rounded-control border border-outline bg-surface px-1.5 text-xs';

/** Route and truck of one day (with its start time and the assignment warning). */
function DayEditor({ driver, weekday, dayName, state, slots, trucks }) {
  const day = state.week[weekday] ?? { routeScheduleId: '', truckId: '' };
  const slot = slots.find((s) => String(s.id) === day.routeScheduleId);
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <select
        aria-label={`Ruta de ${driver.fullName} el ${dayName}`}
        className={SELECT}
        value={day.routeScheduleId}
        onChange={(event) => state.setDay(weekday, { routeScheduleId: event.target.value })}
      >
        <option value="">Descansa</option>
        {slots.map((s) => (
          <option key={s.id} value={s.id}>
            {s.routeName}
          </option>
        ))}
      </select>
      {day.routeScheduleId ? (
        <>
          <select
            aria-label={`Camión de ${driver.fullName} el ${dayName}`}
            className={SELECT}
            value={day.truckId}
            onChange={(event) => state.setDay(weekday, { truckId: event.target.value })}
          >
            <option value="">Elige camión</option>
            {trucks.map((t) => (
              <option key={t.id} value={t.id}>
                {t.economicNumber}
              </option>
            ))}
          </select>
          {slot ? (
            <span className="text-xs text-on-surface-variant">Inicia {slot.startTime}</span>
          ) : null}
        </>
      ) : null}
      {state.warningDays.has(weekday) ? (
        <span className="flex items-start gap-1 text-xs text-warning">
          <MdWarningAmber aria-hidden className="mt-0.5 size-4 shrink-0" />
          No coincide con la asignación vigente de la ruta.
        </span>
      ) : null}
    </div>
  );
}

/** Name, Guardar under it and the result of the last save. */
function DriverHeader({ driver, state }) {
  return (
    <div className="flex flex-col items-start gap-1.5">
      <span className="flex items-center gap-2">
        <PersonAvatar name={driver.fullName} />
        <span className="font-bold break-words">{properName(driver.fullName)}</span>
      </span>
      <Button
        variant="secondary"
        size="sm"
        icon={MdSave}
        onClick={() => state.save.mutate()}
        loading={state.save.isPending}
        disabled={!state.canSave}
      >
        Guardar
      </Button>
      {state.save.error ? (
        <span role="alert" className="text-xs font-normal text-danger">
          {state.save.error.message}
        </span>
      ) : null}
      {state.save.isSuccess ? (
        <span role="status" className="text-xs font-normal text-primary">
          Guardado
        </span>
      ) : null}
    </div>
  );
}

/** Laptop and up: one table row, seven equal columns. */
function DriverRow({ driver, slotsByWeekday, trucks }) {
  const state = useDriverWeek(driver, slotsByWeekday);
  return (
    <tr className="border-b border-divider align-top last:border-0">
      <th scope="row" className="px-2 py-2 text-left text-sm">
        <DriverHeader driver={driver} state={state} />
      </th>
      {WEEKDAYS.map((dayName, index) => (
        <td key={dayName} className="px-1 py-2">
          <DayEditor
            driver={driver}
            weekday={index + 1}
            dayName={dayName}
            state={state}
            slots={slotsByWeekday[index + 1]}
            trucks={trucks}
          />
        </td>
      ))}
    </tr>
  );
}

/** Phone and tablet: a card per driver with the days in a vertical list. */
function DriverCard({ driver, slotsByWeekday, trucks }) {
  const state = useDriverWeek(driver, slotsByWeekday);
  return (
    <li className="flex flex-col gap-3 rounded-card bg-surface p-4 shadow-[var(--shadow-card)]">
      <DriverHeader driver={driver} state={state} />
      <ul className="flex flex-col divide-y divide-divider">
        {WEEKDAYS.map((dayName, index) => (
          <li key={dayName} className="grid grid-cols-[6rem_1fr] items-start gap-2 py-2">
            <span className="pt-1.5 text-sm font-bold">{dayName}</span>
            <DayEditor
              driver={driver}
              weekday={index + 1}
              dayName={dayName}
              state={state}
              slots={slotsByWeekday[index + 1]}
              trucks={trucks}
            />
          </li>
        ))}
      </ul>
    </li>
  );
}

/**
 * Weekly schedule: one row per driver, one column per day with the route (from its
 * route_schedules) and the truck. It is informative: assignments decide who drives (FR-051).
 */
export default function SchedulesPage() {
  const drivers = useQuery({
    queryKey: ['admin', 'drivers', 'active'],
    queryFn: () => api.get('/admin/drivers?status=active&pageSize=500'),
  });
  const routes = useQuery({
    queryKey: ['admin', 'routes', 'all'],
    queryFn: () => api.get('/admin/routes?pageSize=500'),
  });
  const trucks = useQuery({
    queryKey: ['admin', 'trucks', 'all'],
    queryFn: () => api.get('/admin/trucks?pageSize=500'),
  });

  const dashboard = useDashboard();
  const activeTrucks = (trucks.data?.items ?? []).filter((t) => t.status !== 'retired');
  const loading = drivers.isLoading || routes.isLoading || trucks.isLoading;
  const error = drivers.error ?? routes.error ?? trucks.error;
  const slotsByWeekday = Object.fromEntries(
    WEEKDAYS.map((_, index) => [
      index + 1,
      (routes.data?.items ?? []).flatMap((route) =>
        route.schedules
          .filter((s) => s.weekday === index + 1)
          .map((s) => ({
            id: s.id,
            routeName: route.name,
            startTime: s.startTime,
            truckId: route.assignment?.truck.id,
          })),
      ),
    ]),
  );

  return (
    <section className="flex flex-col gap-4" aria-labelledby="schedules-title">
      <PageHeader
        id="schedules-title"
        title="Horarios"
        description="Semana de cada chofer (informativa); quién maneja lo decide la asignación vigente."
        stats={[
          { label: 'Choferes activos', value: drivers.data?.items.length, icon: MdPeople },
          { label: 'Rutas hoy', value: dashboard?.routesToday, icon: MdAltRoute },
          { label: 'Camiones', value: activeTrucks.length || undefined, icon: MdLocalShipping },
        ]}
      />
      {loading ? <p role="status">Cargando…</p> : null}
      {error ? (
        <p role="alert" className="rounded-control bg-danger-container p-3 text-danger">
          {error.message}
        </p>
      ) : null}
      {!loading && !error && (drivers.data?.items.length ?? 0) === 0 ? (
        <EmptyState
          icon={MdCalendarMonth}
          title="Aún no hay choferes activos"
          message="Registra choferes en la sección Choferes para planear su semana."
        />
      ) : null}
      {!loading && !error && drivers.data?.items.length ? (
        <>
          {/* Laptop: fixed layout, a narrow driver column and seven equal day columns. */}
          <div className="hidden rounded-card bg-surface lg:block">
            <table className="w-full table-fixed border-collapse">
              <caption className="sr-only">Horario semanal por chofer</caption>
              <colgroup>
                <col className="w-32" />
                {WEEKDAYS.map((day) => (
                  <col key={day} />
                ))}
              </colgroup>
              <thead>
                <tr className="border-b border-divider text-left text-sm text-on-surface-variant">
                  <th scope="col" className="px-2 py-2">
                    Chofer
                  </th>
                  {WEEKDAYS.map((day) => (
                    <th key={day} scope="col" className="px-1 py-2">
                      {day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {drivers.data.items.map((driver) => (
                  <DriverRow
                    key={driver.id}
                    driver={driver}
                    slotsByWeekday={slotsByWeekday}
                    trucks={activeTrucks}
                  />
                ))}
              </tbody>
            </table>
          </div>
          <ul aria-label="Horario semanal por chofer" className="flex flex-col gap-3 lg:hidden">
            {drivers.data.items.map((driver) => (
              <DriverCard
                key={driver.id}
                driver={driver}
                slotsByWeekday={slotsByWeekday}
                trucks={activeTrucks}
              />
            ))}
          </ul>
        </>
      ) : null}
    </section>
  );
}
