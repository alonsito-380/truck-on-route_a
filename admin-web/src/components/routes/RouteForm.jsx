import { useMutation } from '@tanstack/react-query';
import { useRef, useState } from 'react';
import { MdSave, MdWarningAmber } from 'react-icons/md';
import { api } from '../../services/api';
import { WEEKDAYS } from '../../utils/format';
import { FormError, FormField } from '../FormField';
import { Button } from '../ui/Button';
import { ColoniaOrderList } from './ColoniaOrderList';
import { RoutePathPreview } from './RoutePathPreview';

const initialDays = (schedules = []) =>
  WEEKDAYS.map((_, index) => {
    const found = schedules.find((s) => s.weekday === index + 1);
    return {
      weekday: index + 1,
      enabled: Boolean(found),
      startTime: found?.startTime ?? '06:00',
      endTime: found?.endTime ?? '12:00',
    };
  });

/**
 * Name, colonias in the order the truck visits them (drag or Subir/Bajar), the path and the
 * days with their start and end time. Every change of the colonias generates the path along
 * the streets (POST /admin/routes/generatePath, OSRM) and shows it before saving; drawing it
 * by hand is the advanced option. Shows the API's 422 message and the order warnings.
 */
export function RouteForm({ route, colonias, onSubmit, saving, error, warnings = [] }) {
  const [name, setName] = useState(route?.name ?? '');
  const [path, setPath] = useState(route?.path ?? null);
  const [selectedIds, setSelectedIds] = useState(route?.colonias.map((c) => c.id) ?? []);
  const [days, setDays] = useState(initialDays(route?.schedules));
  const [advanced, setAdvanced] = useState(false);
  const latestRequest = useRef(0);
  const fields = error?.fields ?? {};

  const generation = useMutation({
    mutationFn: ({ coloniaIds }) => api.post('/admin/routes/generatePath', { coloniaIds }),
    // Only the answer for the latest order is used; older ones are dropped.
    onSuccess: (result, { request }) => {
      if (request === latestRequest.current) setPath(result.path);
    },
  });

  function regenerate(ids) {
    latestRequest.current += 1;
    if (ids.length === 0) {
      generation.reset();
      setPath(null);
      return;
    }
    generation.mutate({ coloniaIds: ids, request: latestRequest.current });
  }

  function changeColonias(ids) {
    setSelectedIds(ids);
    regenerate(ids);
  }

  const byId = new Map(colonias.map((c) => [c.id, c]));
  const zones = selectedIds.map((id) => byId.get(id)).filter(Boolean);
  const updateDay = (weekday, change) =>
    setDays((list) => list.map((d) => (d.weekday === weekday ? { ...d, ...change } : d)));

  function submit(event) {
    event.preventDefault();
    onSubmit({
      name: name.trim(),
      path,
      colonias: selectedIds.map((coloniaId, index) => ({ coloniaId, position: index + 1 })),
      schedules: days
        .filter((d) => d.enabled)
        .map(({ weekday, startTime, endTime }) => ({ weekday, startTime, endTime })),
    });
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <FormField
        id="route-name"
        label="Nombre de la ruta"
        value={name}
        onChange={(event) => setName(event.target.value)}
        error={fields.name}
        maxLength={80}
        required
      />

      <ColoniaOrderList
        ids={selectedIds}
        colonias={colonias}
        onChange={changeColonias}
        error={fields.colonias}
      />

      <RoutePathPreview
        path={path}
        onChange={setPath}
        zones={zones}
        byId={byId}
        generation={generation}
        onRegenerate={() => regenerate(selectedIds)}
        canGenerate={selectedIds.length > 0}
        advanced={advanced}
        onToggleAdvanced={() => setAdvanced((value) => !value)}
        error={fields.path ?? fields['path.coordinates']}
      />

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 font-bold">Días de recolección</legend>
        {days.map((day) => (
          <div key={day.weekday} className="flex flex-wrap items-center gap-4">
            <label className="flex min-h-11 w-36 items-center gap-2">
              <input
                type="checkbox"
                className="size-5"
                checked={day.enabled}
                onChange={(event) => updateDay(day.weekday, { enabled: event.target.checked })}
              />
              {WEEKDAYS[day.weekday - 1]}
            </label>
            <label className="flex items-center gap-2">
              Inicio
              <input
                type="time"
                className="min-h-11 rounded-control border border-outline bg-surface px-2"
                value={day.startTime}
                disabled={!day.enabled}
                onChange={(event) => updateDay(day.weekday, { startTime: event.target.value })}
              />
            </label>
            <label className="flex items-center gap-2">
              Fin
              <input
                type="time"
                className="min-h-11 rounded-control border border-outline bg-surface px-2"
                value={day.endTime}
                disabled={!day.enabled}
                onChange={(event) => updateDay(day.weekday, { endTime: event.target.value })}
              />
            </label>
          </div>
        ))}
        {Object.entries(fields)
          .filter(([key]) => key.startsWith('schedules'))
          .map(([key, message]) => (
            <p key={key} className="text-sm text-danger">
              {message}
            </p>
          ))}
      </fieldset>

      {warnings.length > 0 ? (
        <div
          role="status"
          className="flex flex-col gap-1 rounded-control bg-warning-container p-3 text-warning"
        >
          {warnings.map((warning) => (
            <p key={warning.coloniaId} className="flex items-start gap-2">
              <MdWarningAmber aria-hidden className="mt-0.5 size-5 shrink-0" />
              El recorrido entra a {byId.get(warning.coloniaId)?.name ?? 'una colonia'} antes que a
              la colonia anterior de la lista. Revisa el orden.
            </p>
          ))}
        </div>
      ) : null}
      {error && (!error.fields || error.status === 422) ? <FormError error={error} /> : null}

      <div className="flex justify-end">
        <Button
          type="submit"
          icon={MdSave}
          loading={saving}
          disabled={!path || selectedIds.length === 0 || generation.isPending}
        >
          Guardar ruta
        </Button>
      </div>
    </form>
  );
}
