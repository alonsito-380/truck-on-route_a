import { useState } from 'react';
import { MdAdd, MdArrowDownward, MdArrowUpward, MdClose, MdDragIndicator } from 'react-icons/md';
import { FormField } from '../FormField';
import { moveItem } from './routePath';
import { Button } from '../ui/Button';

/**
 * Colonias of the route in the order the truck visits them. They can be reordered by dragging
 * or with Subir/Bajar (keyboard and screen readers); every change calls onChange with the new
 * list of ids.
 */
export function ColoniaOrderList({ ids, colonias, onChange, error }) {
  const [toAdd, setToAdd] = useState('');
  const [dragging, setDragging] = useState(null);
  const byId = new Map(colonias.map((c) => [c.id, c]));
  const available = colonias.filter((c) => !ids.includes(c.id));

  function add() {
    const id = Number(toAdd);
    if (!id) return;
    onChange([...ids, id]);
    setToAdd('');
  }

  function drop(index) {
    if (dragging !== null && dragging !== index) onChange(moveItem(ids, dragging, index));
    setDragging(null);
  }

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 font-bold">Colonias, en el orden en que pasa el camión</legend>
      {ids.length === 0 ? (
        <p className="text-on-surface-variant">
          Agrega las colonias: el recorrido por las calles se genera solo.
        </p>
      ) : (
        <p className="text-sm text-on-surface-variant">
          Arrastra una colonia para cambiar el orden.
        </p>
      )}
      <ol className="flex flex-col gap-1">
        {ids.map((id, index) => {
          const colonia = byId.get(id);
          const label = colonia?.name ?? `Colonia ${id}`;
          return (
            <li
              key={id}
              draggable
              onDragStart={() => setDragging(index)}
              onDragOver={(event) => event.preventDefault()}
              onDrop={() => drop(index)}
              onDragEnd={() => setDragging(null)}
              className={`flex cursor-grab items-center gap-2 rounded-control px-3 py-1 ${
                dragging === index ? 'bg-primary-container opacity-70' : 'bg-surface-variant'
              }`}
            >
              <MdDragIndicator aria-hidden className="size-5 text-on-surface-variant" />
              <span className="w-6 font-bold">{index + 1}.</span>
              <span className="flex-1">{label}</span>
              <Button
                variant="ghost"
                icon={MdArrowUpward}
                aria-label={`Subir ${label}`}
                disabled={index === 0}
                onClick={() => onChange(moveItem(ids, index, index - 1))}
              />
              <Button
                variant="ghost"
                icon={MdArrowDownward}
                aria-label={`Bajar ${label}`}
                disabled={index === ids.length - 1}
                onClick={() => onChange(moveItem(ids, index, index + 1))}
              />
              <Button
                variant="ghost"
                icon={MdClose}
                aria-label={`Quitar ${label}`}
                onClick={() => onChange(ids.filter((x) => x !== id))}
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
        <Button variant="secondary" icon={MdAdd} onClick={add} disabled={!toAdd}>
          Agregar
        </Button>
      </div>
      {error ? <p className="text-sm text-danger">{error}</p> : null}
    </fieldset>
  );
}
