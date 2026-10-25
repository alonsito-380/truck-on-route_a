import { useState } from 'react';
import {
  MdAdd,
  MdArrowDownward,
  MdArrowUpward,
  MdClose,
  MdSave,
  MdWarningAmber,
} from 'react-icons/md';
import { WEEKDAYS } from '../../utils/format';
import { FormError, FormField } from '../FormField';
import { RouteEditor } from '../map/RouteEditor';
import { Button } from '../ui/Button';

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

function move(list, index, delta) {
  const next = [...list];
  const [item] = next.splice(index, 1);
  next.splice(index + delta, 0, item);
  return next;
}

/**
 * Name, path, colonias in the order the truck visits them (with Subir/Bajar) and the days with
 * their start and end time. Shows the API's 422 message and the order warnings.
 */
export function RouteForm({ route, colonias, onSubmit, saving, error, warnings = [] }) {
  const [name, setName] = useState(route?.name ?? '');
  const [path, setPath] = useState(route?.path ?? null);
  const [selectedIds, setSelectedIds] = useState(route?.colonias.map((c) => c.id) ?? []);
  const [days, setDays] = useState(initialDays(route?.schedules));
  const [toAdd, setToAdd] = useState('');
  const fields = error?.fields ?? {};

  const byId = new Map(colonias.map((c) => [c.id, c]));
  const available = colonias.filter((c) => !selectedIds.includes(c.id));
  const zones = selectedIds.map((id) => byId.get(id)).filter(Boolean);
  const updateDay = (weekday, change) =>
    setDays((list) => list.map((d) => (d.weekday === weekday ? { ...d, ...change } : d)));

  function addColonia() {
    const id = Number(toAdd);
    if (!id) return;
    setSelectedIds((ids) => [...ids, id]);
    setToAdd('');
  }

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

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 font-bold">Colonias, en el orden en que pasa el camión</legend>
        {selectedIds.length === 0 ? (
          <p className="text-on-surface-variant">Agrega al menos una colonia.</p>
        ) : null}
        <ol className="flex flex-col gap-1">
          {selectedIds.map((id, index) => {
            const colonia = byId.get(id);
            return (
              <li
                key={id}
                className="flex items-center gap-2 rounded-control bg-surface-variant px-3 py-1"
              >
                <span className="w-6 font-bold">{index + 1}.</span>
                <span className="flex-1">{colonia?.name ?? `Colonia ${id}`}</span>
                <Button
                  variant="ghost"
                  icon={MdArrowUpward}
                  aria-label={`Subir ${colonia?.name}`}
                  disabled={index === 0}
                  onClick={() => setSelectedIds((ids) => move(ids, index, -1))}
                />
                <Button
                  variant="ghost"
                  icon={MdArrowDownward}
                  aria-label={`Bajar ${colonia?.name}`}
                  disabled={index === selectedIds.length - 1}
                  onClick={() => setSelectedIds((ids) => move(ids, index, 1))}
                />
                <Button
                  variant="ghost"
                  icon={MdClose}
                  aria-label={`Quitar ${colonia?.name}`}
                  onClick={() => setSelectedIds((ids) => ids.filter((x) => x !== id))}
                />
              </li>
            );
          })}
        </ol>
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <FormField
              id="route-add-colonia"
              label="Agregar colonia"
              as="select"
              value={toAdd}
              onChange={(event) => setToAdd(event.target.value)}
            >
              <option value="">Elige una colonia</option>
              {available.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </FormField>
          </div>
          <Button variant="secondary" icon={MdAdd} onClick={addColonia} disabled={!toAdd}>
            Agregar
          </Button>
        </div>
        {fields.colonias ? <p className="text-sm text-danger">{fields.colonias}</p> : null}
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <span className="font-bold">Recorrido</span>
        <RouteEditor value={path} onChange={setPath} zones={zones} />
        {fields.path || fields['path.coordinates'] ? (
          <p className="text-sm text-danger">{fields.path ?? fields['path.coordinates']}</p>
        ) : null}
      </div>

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
          disabled={!path || selectedIds.length === 0}
        >
          Guardar ruta
        </Button>
      </div>
    </form>
  );
}
