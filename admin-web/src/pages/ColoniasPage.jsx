import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { MdAdd, MdDelete, MdSave, MdTravelExplore } from 'react-icons/md';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { FormError, FormField } from '../components/FormField';
import { ZoneEditor } from '../components/map/ZoneEditor';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { api } from '../services/api';

const COLONIAS_KEY = ['admin', 'colonias'];

function ColoniaForm({ colonia, otherZones, onSaved, onDeleted }) {
  const [name, setName] = useState(colonia?.name ?? '');
  const [zone, setZone] = useState(colonia?.zone ?? null);
  const [confirming, setConfirming] = useState(false);
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin'] });

  const save = useMutation({
    mutationFn: (body) =>
      colonia
        ? api.patch(`/admin/colonias/${colonia.id}`, body)
        : api.post('/admin/colonias', body),
    onSuccess: (saved) => {
      refresh();
      onSaved(saved);
    },
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/admin/colonias/${colonia.id}`),
    onSuccess: () => {
      refresh();
      setConfirming(false);
      onDeleted();
    },
  });

  const fields = save.error?.fields ?? {};

  function submit(event) {
    event.preventDefault();
    if (!zone) return;
    save.mutate({ name: name.trim(), zone });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 rounded-card bg-surface p-6">
      <h2 className="text-xl font-bold">{colonia ? `Editar ${colonia.name}` : 'Nueva colonia'}</h2>
      <FormField
        id="colonia-name"
        label="Nombre"
        value={name}
        onChange={(event) => setName(event.target.value)}
        error={fields.name}
        maxLength={120}
        required
      />
      <div className="flex flex-col gap-1.5">
        <span className="font-bold">Zona</span>
        <ZoneEditor value={zone} onChange={setZone} otherZones={otherZones} />
        {fields.zone ? <p className="text-sm text-danger">{fields.zone}</p> : null}
      </div>
      {colonia && colonia.routeCount > 0 ? (
        <p className="text-sm text-on-surface-variant">
          Esta colonia está en {colonia.routeCount} ruta(s). Si cambias la zona, guarda de nuevo
          esas rutas para recalcular dónde entra y sale el camión.
        </p>
      ) : null}
      {save.error && !save.error.fields ? <FormError error={save.error} /> : null}
      {save.isSuccess ? (
        <p role="status" className="text-primary">
          Colonia guardada.
        </p>
      ) : null}
      <div className="flex justify-between gap-3">
        {colonia ? (
          <Button variant="ghost" icon={MdDelete} onClick={() => setConfirming(true)}>
            Dar de baja
          </Button>
        ) : (
          <span />
        )}
        <Button type="submit" icon={MdSave} loading={save.isPending} disabled={!zone}>
          Guardar colonia
        </Button>
      </div>

      <ConfirmDialog
        open={confirming}
        title="Dar de baja la colonia"
        message={`${colonia?.name} dejará de aparecer en la app y en el panel.`}
        confirmLabel="Dar de baja"
        danger
        loading={remove.isPending}
        error={remove.error}
        onConfirm={() => remove.mutate()}
        onCancel={() => setConfirming(false)}
      />
    </form>
  );
}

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
  const otherZones = all.filter((c) => c.id !== selected);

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
              message="Selecciona una de la lista para ver y editar su zona, o crea una nueva."
              actionLabel="Nueva colonia"
              onAction={() => setSelected('new')}
            />
          )}
        </div>
      </div>
    </section>
  );
}
