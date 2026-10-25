import { useState } from 'react';
import { FormError, FormField } from '../FormField';
import { Button } from '../ui/Button';
import { TRUCK_STATUS_LABELS } from './truckStatus';

/** Create (with the GPS identifier) or edit a truck. `error` is the last ApiError. */
export function TruckForm({ truck, onSubmit, onCancel, saving, error }) {
  const editing = Boolean(truck);
  const [form, setForm] = useState({
    economicNumber: truck?.economicNumber ?? '',
    plates: truck?.plates ?? '',
    status: truck?.status ?? 'active',
    deviceUid: '',
  });
  const fields = error?.fields ?? {};
  const update = (field) => (event) => setForm((f) => ({ ...f, [field]: event.target.value }));

  function submit(event) {
    event.preventDefault();
    const { economicNumber, plates, status } = form;
    onSubmit(editing ? { economicNumber, plates, status } : form);
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <FormField
        id="truck-number"
        label="Número económico"
        value={form.economicNumber}
        onChange={update('economicNumber')}
        error={fields.economicNumber}
        maxLength={20}
        required
      />
      <FormField
        id="truck-plates"
        label="Placas"
        value={form.plates}
        onChange={update('plates')}
        error={fields.plates}
        maxLength={15}
        required
      />
      <FormField
        id="truck-status"
        label="Estado"
        as="select"
        value={form.status}
        onChange={update('status')}
        error={fields.status}
      >
        {Object.entries(TRUCK_STATUS_LABELS).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </FormField>
      {editing ? null : (
        <FormField
          id="truck-device"
          label="Identificador del GPS"
          hint="El número de serie o IMEI que envía el dispositivo en X-Device-Id."
          value={form.deviceUid}
          onChange={update('deviceUid')}
          error={fields.deviceUid}
          maxLength={64}
          required
        />
      )}
      {error && !error.fields ? <FormError error={error} /> : null}
      <div className="flex justify-end gap-3">
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Cancelar
        </Button>
        <Button type="submit" loading={saving}>
          {editing ? 'Guardar cambios' : 'Registrar camión'}
        </Button>
      </div>
    </form>
  );
}
