import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { MdCalendarMonth, MdSave, MdWarningAmber } from 'react-icons/md';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { api } from '../services/api';
import { WEEKDAYS } from '../utils/format';

const SELECT = 'min-h-11 w-full rounded-control border border-outline bg-surface px-2 text-sm';

/** Days of the driver's week as { [weekday]: { routeScheduleId, truckId } } (strings for selects). */
const toWeek = (shifts) =>
  Object.fromEntries(
    shifts.map((s) => [
      s.weekday,
      { routeScheduleId: String(s.routeScheduleId), truckId: String(s.truck.id) },
    ]),
  );

function DriverWeek({ driver, slotsByWeekday, trucks }) {
  const queryClient = useQueryClient();
  const shiftsKey = ['admin', 'drivers', driver.id, 'shifts'];
  const shifts = useQuery({
    queryKey: shiftsKey,
    queryFn: () => api.get(`/admin/drivers/${driver.id}/shifts`),
  });
  const [draft, setDraft] = useState(null);
  const week = draft ?? toWeek(shifts.data?.shifts ?? []);

  const save = useMutation({
    mutationFn: () =>
      api.put(`/admin/drivers/${driver.id}/shifts`, {
        shifts: Object.values(week)
          .filter((day) => day.routeScheduleId && day.truckId)
          .map((day) => ({
            routeScheduleId: Number(day.routeScheduleId),
            truckId: Number(day.truckId),
          })),
      }),
    onSuccess: (result) => {
      queryClient.setQueryData(shiftsKey, { shifts: result.shifts, warnings: [] });
      setDraft(null);
    },
  });
  const warningDays = new Set((save.data?.warnings ?? []).map((w) => w.weekday));

  function setDay(weekday, change) {
    const current = week[weekday] ?? { routeScheduleId: '', truckId: '' };
    const next = { ...current, ...change };
    if (change.routeScheduleId !== undefined) {
      // Suggest the truck of the route's current assignment.
      const slot = slotsByWeekday[weekday].find((s) => String(s.id) === change.routeScheduleId);
      if (slot?.truckId && !current.truckId) next.truckId = String(slot.truckId);
      if (!change.routeScheduleId) next.truckId = '';
    }
    setDraft({ ...week, [weekday]: next });
  }

  const incomplete = Object.values(week).some(
    (day) => Boolean(day.routeScheduleId) !== Boolean(day.truckId),
  );

  return (
    <tr className="border-b border-divider align-top last:border-0">
      <th scope="row" className="px-3 py-3 text-left">
        <div className="flex flex-col gap-2">
          <span className="font-bold">{driver.fullName}</span>
          <Button
            variant="secondary"
            icon={MdSave}
            onClick={() => save.mutate()}
            loading={save.isPending}
            disabled={!draft || incomplete}
          >
            Guardar
          </Button>
          {save.error ? (
            <span role="alert" className="text-sm font-normal text-danger">
              {save.error.message}
            </span>
          ) : null}
          {save.isSuccess ? (
            <span role="status" className="text-sm font-normal text-primary">
              Guardado
            </span>
          ) : null}
        </div>
      </th>
      {WEEKDAYS.map((dayName, index) => {
        const weekday = index + 1;
        const day = week[weekday] ?? { routeScheduleId: '', truckId: '' };
        const slots = slotsByWeekday[weekday];
        const slot = slots.find((s) => String(s.id) === day.routeScheduleId);
        return (
          <td key={weekday} className="min-w-40 px-2 py-3">
            <div className="flex flex-col gap-1.5">
              <select
                aria-label={`Ruta de ${driver.fullName} el ${dayName}`}
                className={SELECT}
                value={day.routeScheduleId}
                onChange={(event) => setDay(weekday, { routeScheduleId: event.target.value })}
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
                    onChange={(event) => setDay(weekday, { truckId: event.target.value })}
                  >
                    <option value="">Elige camión</option>
                    {trucks.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.economicNumber}
                      </option>
                    ))}
                  </select>
                  {slot ? (
                    <span className="text-sm text-on-surface-variant">Inicia {slot.startTime}</span>
                  ) : null}
                </>
              ) : null}
              {warningDays.has(weekday) ? (
                <span className="flex items-start gap-1 text-sm text-warning">
                  <MdWarningAmber aria-hidden className="mt-0.5 size-4 shrink-0" />
                  No coincide con la asignación vigente de la ruta.
                </span>
              ) : null}
            </div>
          </td>
        );
      })}
    </tr>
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
      <div className="flex flex-col gap-1">
        <h1 id="schedules-title" className="text-2xl font-bold">
          Horarios
        </h1>
        <p className="text-on-surface-variant">
          El horario semanal es informativo para el chofer; quién maneja cada ruta lo decide la
          asignación vigente.
        </p>
      </div>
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
        <div className="overflow-x-auto rounded-card bg-surface">
          <table className="w-full border-collapse">
            <caption className="sr-only">Horario semanal por chofer</caption>
            <thead>
              <tr className="border-b border-divider text-left text-sm text-on-surface-variant">
                <th scope="col" className="px-3 py-3">
                  Chofer
                </th>
                {WEEKDAYS.map((day) => (
                  <th key={day} scope="col" className="px-2 py-3">
                    {day}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {drivers.data.items.map((driver) => (
                <DriverWeek
                  key={driver.id}
                  driver={driver}
                  slotsByWeekday={slotsByWeekday}
                  trucks={(trucks.data?.items ?? []).filter((t) => t.status !== 'retired')}
                />
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </section>
  );
}
