import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { MdAdd, MdTravelExplore } from 'react-icons/md';
import { ColoniaForm } from '../components/colonias/ColoniaForm';
import { FormField } from '../components/FormField';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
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
  const current = all.find((c) => c.id === selected) ?? null;
  const otherZones = useMemo(
    () => (colonias.data ?? []).filter((c) => c.id !== selected),
    [colonias.data, selected],
  );

  return (
    <section className="flex flex-col gap-4" aria-labelledby="colonias-title">
      <div className="flex items-center justify-between">
        <h1 id="colonias-title" className="text-2xl font-bold">
          Colonias
        </h1>
        <Button icon={MdAdd} onClick={() => setSelected('new')}>
          Nueva colonia
        </Button>
      </div>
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
                  aria-current={colonia.id === selected || undefined}
                  className={`flex min-h-11 w-full items-center justify-between rounded-control px-3 text-left ${
                    colonia.id === selected
                      ? 'bg-primary-container font-bold text-on-primary-container'
                      : 'bg-surface hover:bg-surface-variant'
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
          {selected === 'new' || current ? (
            <ColoniaForm
              key={selected}
              colonia={current}
              otherZones={otherZones}
              onSaved={(saved) => setSelected(saved.id)}
              onDeleted={() => setSelected(null)}
            />
          ) : selected ? (
            <p role="status">Cargando…</p>
          ) : (
            <EmptyState
              icon={MdTravelExplore}
              title="Elige una colonia"
              message="Selecciona una de la lista para ver y editar su zona, o crea una nueva escribiendo solo su nombre."
              actionLabel="Nueva colonia"
              onAction={() => setSelected('new')}
            />
          )}
        </div>
      </div>
    </section>
  );
}
