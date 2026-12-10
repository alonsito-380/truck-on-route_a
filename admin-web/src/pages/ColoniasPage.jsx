import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { MdAdd, MdAltRoute, MdTravelExplore, MdWrongLocation } from 'react-icons/md';
import { ColoniaForm } from '../components/colonias/ColoniaForm';
import { FormField } from '../components/FormField';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { PageHeader } from '../components/ui/PageHeader';
import { api } from '../services/api';

const COLONIAS_KEY = ['admin', 'colonias'];

export default function ColoniasPage() {
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState(null); // colonia id, 'new' or null
  const colonias = useQuery({
    queryKey: COLONIAS_KEY,
    queryFn: () => api.get('/admin/colonias'),
  });

  const all = colonias.data ?? [];
  const term = search.trim().toLowerCase();
  const visible = term ? all.filter((c) => c.name.toLowerCase().includes(term)) : all;
  // With no choice yet (or after a deletion) the first colonia of the list opens with its map.
  const active = selected ?? visible[0]?.id ?? null;
  const current = all.find((c) => c.id === active) ?? null;
  const otherZones = useMemo(
    () => (colonias.data ?? []).filter((c) => c.id !== active),
    [colonias.data, active],
  );
  const withRoute = all.filter((c) => c.routeCount > 0).length;

  return (
    <section className="flex flex-col gap-4" aria-labelledby="colonias-title">
      <PageHeader
        id="colonias-title"
        title="Colonias"
        description="Zonas de la ciudad que recorre el camión."
        stats={
          colonias.data
            ? [
                { label: 'Colonias', value: all.length, icon: MdTravelExplore },
                { label: 'Con ruta', value: withRoute, icon: MdAltRoute },
                { label: 'Sin ruta', value: all.length - withRoute, icon: MdWrongLocation },
              ]
            : []
        }
        action={
          <Button variant="secondary" icon={MdAdd} onClick={() => setSelected('new')}>
            Nueva colonia
          </Button>
        }
      />
      <div className="flex gap-4">
        <aside className="flex w-80 shrink-0 flex-col gap-3">
          <FormField
            id="colonias-search"
            label="Buscar colonia"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          {colonias.isLoading ? <p role="status">Cargando…</p> : null}
          {colonias.error ? (
            <p role="alert" className="text-danger">
              {colonias.error.message}
            </p>
          ) : null}
          <ul className="flex flex-col gap-1" aria-label="Colonias">
            {visible.map((colonia) => (
              <li key={colonia.id}>
                <button
                  type="button"
                  onClick={() => setSelected(colonia.id)}
                  aria-current={colonia.id === active || undefined}
                  className={`flex min-h-11 w-full items-center justify-between rounded-control px-3 text-left ${
                    colonia.id === active
                      ? 'bg-primary-container font-bold text-on-primary-container ring-2 ring-primary'
                      : 'bg-surface shadow-[var(--shadow-card)] hover:bg-primary-container/40'
                  }`}
                >
                  {colonia.name}
                  <span className="text-sm text-on-surface-variant">
                    {colonia.routeCount} ruta(s)
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {!colonias.isLoading && visible.length === 0 ? (
            <p className="text-on-surface-variant">
              {term ? 'No encontramos colonias con ese nombre.' : 'Aún no hay colonias.'}
            </p>
          ) : null}
        </aside>
        <div className="flex-1">
          {active === 'new' || current ? (
            <ColoniaForm
              key={active}
              colonia={current}
              otherZones={otherZones}
              onSaved={(saved) => setSelected(saved.id)}
              onDeleted={() => setSelected(null)}
            />
          ) : active ? (
            <p role="status">Cargando…</p>
          ) : colonias.isLoading ? null : (
            <EmptyState
              icon={MdTravelExplore}
              title={term ? 'Sin resultados' : 'Aún no hay colonias'}
              message={
                term
                  ? 'No encontramos colonias con ese nombre.'
                  : 'Crea la primera escribiendo solo su nombre: la zona se busca en el mapa.'
              }
              actionLabel="Nueva colonia"
              onAction={() => setSelected('new')}
            />
          )}
        </div>
      </div>
    </section>
  );
}
