import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { MdLinkOff, MdLocalShipping, MdSwapHoriz } from 'react-icons/md';
import { api } from '../../services/api';
import { properName } from '../../utils/format';
import { formatDateTime } from '../../utils/format';
import { ConfirmDialog } from '../ConfirmDialog';
import { FormField } from '../FormField';
import { Button } from '../ui/Button';

/**
 * Current assignment of a route (truck, driver, date and time) and the controls to assign,
 * replace or remove it, each with a confirmation. Only free active trucks and drivers are offered.
 */
export function AssignmentPanel({ route }) {
  const queryClient = useQueryClient();
  const current = route.assignment;
  const [truckId, setTruckId] = useState(String(current?.truck.id ?? ''));
  const [driverId, setDriverId] = useState(String(current?.driver.id ?? ''));
  const [confirm, setConfirm] = useState(null); // 'assign' | 'remove'

  const trucks = useQuery({
    queryKey: ['admin', 'trucks', 'all'],
    queryFn: () => api.get('/admin/trucks?pageSize=500'),
  });
  const drivers = useQuery({
    queryKey: ['admin', 'drivers', 'active'],
    queryFn: () => api.get('/admin/drivers?status=active&pageSize=500'),
  });
  const freeTrucks = (trucks.data?.items ?? []).filter(
    (t) => t.status === 'active' && (!t.route || t.route.id === route.id),
  );
  const freeDrivers = (drivers.data?.items ?? []).filter(
    (d) => !d.route || d.route.id === route.id,
  );

  const done = () => {
    setConfirm(null);
    queryClient.invalidateQueries({ queryKey: ['admin'] });
  };
  const assign = useMutation({
    mutationFn: () =>
      api.put(`/admin/routes/${route.id}/assignment`, {
        truckId: Number(truckId),
        driverId: Number(driverId),
      }),
    onSuccess: done,
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/admin/routes/${route.id}/assignment`),
    onSuccess: () => {
      setTruckId('');
      setDriverId('');
      done();
    },
  });

  const unchanged =
    current && Number(truckId) === current.truck.id && Number(driverId) === current.driver.id;
  const truckName = freeTrucks.find((t) => t.id === Number(truckId))?.economicNumber;
  const driverName = freeDrivers.find((d) => d.id === Number(driverId))?.fullName;

  return (
    <section
      aria-labelledby="assignment-title"
      className="flex flex-col gap-4 rounded-card bg-surface p-6"
    >
      <h2 id="assignment-title" className="text-xl font-bold">
        Asignación
      </h2>
      {current ? (
        <p className="flex items-start gap-2">
          <MdLocalShipping aria-hidden className="mt-0.5 size-5 text-primary" />
          <span>
            <b>{current.truck.economicNumber}</b> con <b>{properName(current.driver.fullName)}</b>,
            desde el {formatDateTime(current.assignedAt)}.
          </span>
        </p>
      ) : (
        <p className="text-on-surface-variant">Esta ruta no tiene camión asignado.</p>
      )}
      <div className="grid grid-cols-2 gap-4">
        <FormField
          id="assignment-truck"
          label="Camión"
          as="select"
          value={truckId}
          onChange={(event) => setTruckId(event.target.value)}
        >
          <option value="">Elige un camión</option>
          {freeTrucks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.economicNumber} ({t.plates})
            </option>
          ))}
        </FormField>
        <FormField
          id="assignment-driver"
          label="Chofer"
          as="select"
          value={driverId}
          onChange={(event) => setDriverId(event.target.value)}
        >
          <option value="">Elige un chofer</option>
          {freeDrivers.map((d) => (
            <option key={d.id} value={d.id}>
              {properName(d.fullName)}
            </option>
          ))}
        </FormField>
      </div>
      {trucks.isSuccess && freeTrucks.length === 0 ? (
        <p className="text-sm text-on-surface-variant">
          No hay camiones activos libres. Registra uno o quita su asignación en otra ruta.
        </p>
      ) : null}
      <div className="flex justify-end gap-3">
        {current ? (
          <Button variant="ghost" icon={MdLinkOff} onClick={() => setConfirm('remove')}>
            Quitar asignación
          </Button>
        ) : null}
        <Button
          icon={current ? MdSwapHoriz : MdLocalShipping}
          disabled={!truckId || !driverId || unchanged}
          onClick={() => {
            assign.reset();
            setConfirm('assign');
          }}
        >
          {current ? 'Sustituir' : 'Asignar'}
        </Button>
      </div>

      <ConfirmDialog
        open={confirm === 'assign'}
        title={current ? 'Sustituir la asignación' : 'Asignar camión y chofer'}
        message={`${truckName} con ${driverName} quedarán a cargo de ${route.name}. Los ciudadanos y el chofer verán el cambio en unos segundos.`}
        confirmLabel={current ? 'Sustituir' : 'Asignar'}
        loading={assign.isPending}
        error={assign.error}
        onConfirm={() => assign.mutate()}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === 'remove'}
        title="Quitar la asignación"
        message={`${route.name} se quedará sin camión y el chofer pasará a Inactivo.`}
        confirmLabel="Quitar"
        danger
        loading={remove.isPending}
        error={remove.error}
        onConfirm={() => remove.mutate()}
        onCancel={() => setConfirm(null)}
      />
    </section>
  );
}
