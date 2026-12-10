import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { MdAdd, MdAltRoute, MdDelete, MdLocalShipping, MdPerson, MdToday } from 'react-icons/md';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AssignmentPanel } from '../components/routes/AssignmentPanel';
import { RouteForm } from '../components/routes/RouteForm';
import { RouteSketch } from '../components/routes/RouteSketch';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { useDashboard } from '../hooks/usePanelStats';
import { api } from '../services/api';
import { properName, weekdayName } from '../utils/format';

function RouteDetail({ route, colonias, initialWarnings = [], onSaved, onDeleted }) {
  const queryClient = useQueryClient();
  const [warnings, setWarnings] = useState(initialWarnings);
  const [confirming, setConfirming] = useState(false);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin'] });

  const save = useMutation({
    mutationFn: (body) =>
      route ? api.patch(`/admin/routes/${route.id}`, body) : api.post('/admin/routes', body),
    onSuccess: (result) => {
      setWarnings(result.warnings);
      refresh();
      onSaved(result);
    },
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/admin/routes/${route.id}`),
    onSuccess: () => {
      refresh();
      onDeleted();
    },
  });

  return (
    <div className="flex flex-col gap-4">
      <section className="flex flex-col gap-4 rounded-card bg-surface p-6">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold">{route ? route.name : 'Nueva ruta'}</h2>
          {route ? (
            <Button variant="ghost" icon={MdDelete} onClick={() => setConfirming(true)}>
              Dar de baja
            </Button>
          ) : null}
        </div>
        <RouteForm
          route={route}
          colonias={colonias}
          onSubmit={(body) => save.mutate(body)}
          saving={save.isPending}
          error={save.error}
          warnings={warnings}
        />
        {save.isSuccess && warnings.length === 0 ? (
          <p role="status" className="text-primary">
            Ruta guardada.
          </p>
        ) : null}
      </section>
      {route ? <AssignmentPanel key={route.assignment?.id ?? 'none'} route={route} /> : null}
      <ConfirmDialog
        open={confirming}
        title="Dar de baja la ruta"
        message={`${route?.name} dejará de aparecer para los ciudadanos. Primero quita su asignación.`}
        confirmLabel="Dar de baja"
        danger
        loading={remove.isPending}
        error={remove.error}
        onConfirm={() => remove.mutate()}
        onCancel={() => setConfirming(false)}
      />
    </div>
  );
}

export default function RoutesPage() {
  const [selected, setSelected] = useState(null); // route id, 'new' or null
  // A new route remounts its detail under its id; the warnings of that save survive here.
  const [savedWarnings, setSavedWarnings] = useState({});
  const routes = useQuery({
    queryKey: ['admin', 'routes', 'all'],
    queryFn: () => api.get('/admin/routes?pageSize=500'),
  });
  const colonias = useQuery({
    queryKey: ['admin', 'colonias'],
    queryFn: () => api.get('/admin/colonias'),
  });

  const dashboard = useDashboard();
  const all = routes.data?.items ?? [];
  // With no choice yet (or after a deletion) the first route opens with its map.
  const active = selected ?? all[0]?.id ?? null;
  const current = all.find((r) => r.id === active) ?? null;

  return (
    <section className="flex flex-col gap-4" aria-labelledby="routes-title">
      <PageHeader
        id="routes-title"
        title="Rutas"
        description="Recorridos, días de servicio y el camión asignado a cada ruta."
        stats={
          routes.data
            ? [
                { label: 'Rutas', value: all.length, icon: MdAltRoute },
                {
                  label: 'Con camión',
                  value: all.filter((r) => r.assignment).length,
                  icon: MdLocalShipping,
                },
                { label: 'Hoy', value: dashboard?.routesToday, icon: MdToday },
              ]
            : []
        }
        action={
          <Button variant="secondary" icon={MdAdd} onClick={() => setSelected('new')}>
            Nueva ruta
          </Button>
        }
      />
      <div className="flex items-start gap-4">
        <aside className="flex w-80 shrink-0 flex-col gap-2">
          {routes.isLoading ? <p role="status">Cargando…</p> : null}
          {routes.error ? (
            <p role="alert" className="text-danger">
              {routes.error.message}
            </p>
          ) : null}

          <ul className="flex flex-col gap-2" aria-label="Rutas">
            {all.map((route) => (
              <li key={route.id}>
                <button
                  type="button"
                  onClick={() => setSelected(route.id)}
                  aria-current={route.id === active || undefined}
                  className={`flex w-full flex-col items-start gap-2 rounded-card p-4 text-left shadow-[var(--shadow-card)] ${
                    route.id === active
                      ? 'bg-primary-container text-on-primary-container ring-2 ring-primary'
                      : 'bg-surface hover:bg-surface-variant'
                  }`}
                >
                  <span className="font-bold">{route.name}</span>
                  <RouteSketch path={route.path} name={route.name} />
                  <span className="text-sm">
                    {route.colonias.length} colonia(s) ·{' '}
                    {route.schedules.map((s) => weekdayName(s.weekday).slice(0, 3)).join(', ') ||
                      'sin días'}
                  </span>
                  {route.assignment ? (
                    <span className="flex flex-col gap-0.5 text-sm">
                      <span className="flex items-center gap-1.5">
                        <MdLocalShipping aria-hidden className="size-4 shrink-0" />
                        Camión {route.assignment.truck?.economicNumber}
                      </span>
                      {route.assignment.driver?.fullName ? (
                        <span className="flex items-center gap-1.5">
                          <MdPerson aria-hidden className="size-4 shrink-0" />
                          {properName(route.assignment.driver.fullName)}
                        </span>
                      ) : null}
                    </span>
                  ) : (
                    <Badge status="no_truck" />
                  )}
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <div className="flex-1">
          {colonias.isLoading ? <p role="status">Cargando…</p> : null}
          {colonias.data && (active === 'new' || current) ? (
            <RouteDetail
              key={active}
              route={current}
              colonias={colonias.data}
              initialWarnings={savedWarnings[active]}
              onSaved={({ route, warnings }) => {
                setSavedWarnings((all) => ({ ...all, [route.id]: warnings }));
                setSelected(route.id);
              }}
              onDeleted={() => setSelected(null)}
            />
          ) : null}
          {colonias.data && active && active !== 'new' && !current ? (
            <p role="status">Cargando…</p>
          ) : null}
          {!routes.isLoading && !routes.error && !active ? (
            <EmptyState
              tone="brand"
              icon={MdAltRoute}
              title="Aún no hay rutas"
              message="Crea la primera ruta: elige sus colonias, sus días y el recorrido se traza solo por las calles."
              actionLabel="Nueva ruta"
              onAction={() => setSelected('new')}
            />
          ) : null}
        </div>
      </div>
    </section>
  );
}
