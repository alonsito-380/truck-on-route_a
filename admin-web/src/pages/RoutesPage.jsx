import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { MdAdd, MdAltRoute, MdDelete } from 'react-icons/md';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { AssignmentPanel } from '../components/routes/AssignmentPanel';
import { RouteForm } from '../components/routes/RouteForm';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { api } from '../services/api';
import { weekdayName } from '../utils/format';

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

  const all = routes.data?.items ?? [];
  const current = all.find((r) => r.id === selected) ?? null;

  return (
    <section className="flex flex-col gap-4" aria-labelledby="routes-title">
      <div className="flex items-center justify-between">
        <h1 id="routes-title" className="text-2xl font-bold">
          Rutas
        </h1>
        <Button icon={MdAdd} onClick={() => setSelected('new')}>
          Nueva ruta
        </Button>
      </div>
      <div className="flex items-start gap-4">
        <aside className="flex w-80 shrink-0 flex-col gap-2">
          {routes.isLoading ? <p role="status">Cargando…</p> : null}
          {routes.error ? (
            <p role="alert" className="text-danger">
              {routes.error.message}
            </p>
          ) : null}
          {!routes.isLoading && all.length === 0 ? (
            <p className="text-on-surface-variant">Aún no hay rutas.</p>
          ) : null}
          <ul className="flex flex-col gap-2" aria-label="Rutas">
            {all.map((route) => (
              <li key={route.id}>
                <button
                  type="button"
                  onClick={() => setSelected(route.id)}
                  aria-current={route.id === selected || undefined}
                  className={`flex w-full flex-col items-start gap-1 rounded-card p-4 text-left ${
                    route.id === selected
                      ? 'bg-primary-container text-on-primary-container'
                      : 'bg-surface hover:bg-surface-variant'
                  }`}
                >
                  <span className="font-bold">{route.name}</span>
                  <span className="text-sm">
                    {route.colonias.length} colonia(s) ·{' '}
                    {route.schedules.map((s) => weekdayName(s.weekday).slice(0, 3)).join(', ') ||
                      'sin días'}
                  </span>
                  <Badge
                    status={route.assignment ? 'active' : 'no_truck'}
                    detail={route.assignment?.truck.economicNumber}
                  />
                </button>
              </li>
            ))}
          </ul>
        </aside>
        <div className="flex-1">
          {colonias.isLoading ? <p role="status">Cargando…</p> : null}
          {colonias.data && (selected === 'new' || current) ? (
            <RouteDetail
              key={selected}
              route={current}
              colonias={colonias.data}
              initialWarnings={savedWarnings[selected]}
              onSaved={({ route, warnings }) => {
                setSavedWarnings((all) => ({ ...all, [route.id]: warnings }));
                setSelected(route.id);
              }}
              onDeleted={() => setSelected(null)}
            />
          ) : null}
          {colonias.data && selected && selected !== 'new' && !current ? (
            <p role="status">Cargando…</p>
          ) : null}
          {!selected ? (
            <EmptyState
              icon={MdAltRoute}
              title="Elige una ruta"
              message="Selecciona una ruta para editar su recorrido, sus días y su asignación."
              actionLabel="Nueva ruta"
              onAction={() => setSelected('new')}
            />
          ) : null}
        </div>
      </div>
    </section>
  );
}
