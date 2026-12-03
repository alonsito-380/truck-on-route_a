import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { MdDelete, MdSave, MdSearch, MdTouchApp } from 'react-icons/md';
import { api } from '../../services/api';
import { DEFAULT_RADIUS_M, circlePolygon } from '../../utils/geo';
import { ConfirmDialog } from '../ConfirmDialog';
import { FormError, FormField } from '../FormField';
import { ZoneEditor } from '../map/ZoneEditor';
import { Button } from '../ui/Button';
import { LookupResults, RadiusField } from './LookupResults';

/**
 * A colonia is created by its name: "Buscar en el mapa" asks OpenStreetMap (through the API)
 * for its outline, or its point (then a circle of adjustable radius). With several results the
 * admin chooses one; with none, a click on the map sets the center. The zone is shown on the
 * map before saving. Drawing it by hand is the advanced option.
 */
export function ColoniaForm({ colonia, otherZones, onSaved, onDeleted }) {
  const [name, setName] = useState(colonia?.name ?? '');
  const [zone, setZone] = useState(colonia?.zone ?? null);
  const [results, setResults] = useState(null);
  const [chosenId, setChosenId] = useState(null);
  const [center, setCenter] = useState(null); // [lng, lat] when the zone is a circle
  const [radiusM, setRadiusM] = useState(DEFAULT_RADIUS_M);
  const [picking, setPicking] = useState(false);
  const [advanced, setAdvanced] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin'] });

  const lookup = useMutation({
    mutationFn: (text) => api.get(`/admin/colonias/lookup?name=${encodeURIComponent(text)}`),
    onSuccess: ({ results: found }) => {
      setResults(found);
      setPicking(found.length === 0);
      // A single colonia-like result is used right away; a street only when the admin picks it.
      if (found.length === 1 && found[0].type !== 'street') choose(found[0]);
      else setChosenId(null);
    },
    onError: () => setPicking(true),
  });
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

  function choose(result) {
    setChosenId(result.id);
    setPicking(false);
    if (result.kind === 'polygon') {
      setCenter(null);
      setZone(result.zone);
    } else {
      setCenter(result.center.coordinates);
      setZone(circlePolygon(result.center.coordinates, radiusM));
    }
  }

  function changeRadius(value) {
    setRadiusM(value);
    if (center) setZone(circlePolygon(center, value));
  }

  function pickCenter(position) {
    if (!picking) return;
    setChosenId(null);
    setCenter(position);
    setZone(circlePolygon(position, radiusM));
  }

  function search(event) {
    event?.preventDefault();
    if (name.trim()) lookup.mutate(name.trim());
  }

  function submit(event) {
    event.preventDefault();
    if (!zone) return;
    save.mutate({ name: name.trim(), zone });
  }

  const fields = save.error?.fields ?? {};

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4 rounded-card bg-surface p-6">
      <h2 className="text-xl font-bold">{colonia ? `Editar ${colonia.name}` : 'Nueva colonia'}</h2>
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <FormField
            id="colonia-name"
            label="Nombre"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && search(event)}
            error={fields.name}
            maxLength={120}
            required
          />
        </div>
        <Button
          variant="secondary"
          icon={MdSearch}
          onClick={search}
          loading={lookup.isPending}
          disabled={!name.trim()}
        >
          Buscar en el mapa
        </Button>
      </div>

      {lookup.error ? <FormError error={lookup.error} /> : null}
      <LookupResults results={results} chosenId={chosenId} onChoose={choose} />
      {center ? <RadiusField value={radiusM} onChange={changeRadius} /> : null}

      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold">Zona</span>
          <div className="flex gap-2">
            <Button
              variant={picking ? 'primary' : 'ghost'}
              icon={MdTouchApp}
              onClick={() => setPicking((value) => !value)}
            >
              Marcar el centro en el mapa
            </Button>
            <Button variant="ghost" onClick={() => setAdvanced((value) => !value)}>
              {advanced ? 'Ocultar dibujo a mano' : 'Avanzado: dibujar zona'}
            </Button>
          </div>
        </div>
        {picking ? (
          <p role="status" className="text-sm text-primary">
            Da clic en el mapa en el centro de la colonia: se marcará un círculo de {radiusM} m.
          </p>
        ) : null}
        <ZoneEditor
          value={zone}
          onChange={(drawn) => {
            setCenter(null);
            setZone(drawn);
          }}
          otherZones={otherZones}
          showTools={advanced}
          onMapClick={pickCenter}
        />
        {!zone ? (
          <p className="text-sm text-on-surface-variant">
            Escribe el nombre y pulsa “Buscar en el mapa”: la zona aparecerá aquí antes de guardar.
          </p>
        ) : null}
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
        <Button
          type="submit"
          icon={MdSave}
          loading={save.isPending}
          disabled={!zone || !name.trim()}
        >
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
