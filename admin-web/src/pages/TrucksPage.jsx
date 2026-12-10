import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  MdAdd,
  MdDelete,
  MdEdit,
  MdKey,
  MdLocalShipping,
  MdReportProblem,
  MdRoute,
  MdSignalCellularConnectedNoInternet0Bar,
} from 'react-icons/md';
import { ConfirmDialog, Dialog } from '../components/ConfirmDialog';
import { DataTable } from '../components/DataTable';
import { DriverReports } from '../components/reports/DriverReports';
import { FormField } from '../components/FormField';
import { DeviceKeyDialog } from '../components/trucks/DeviceKeyDialog';
import { TruckForm } from '../components/trucks/TruckForm';
import { TRUCK_STATUS_LABELS } from '../components/trucks/truckStatus';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { useDashboard } from '../hooks/usePanelStats';
import { api } from '../services/api';
import { properName, timeAgo } from '../utils/format';

const PAGE_SIZE = 25;

export default function TrucksPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ q: '', displayStatus: '' });
  const setFilter = (field) => (event) => {
    setPage(1);
    setFilters((current) => ({ ...current, [field]: event.target.value }));
  };
  // { type: 'create' | 'edit' | 'retire' | 'rotate' | 'key', truck?, deviceKey? }
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);

  const trucks = useQuery({
    queryKey: ['admin', 'trucks', page, filters],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), pageSize: String(PAGE_SIZE) });
      if (filters.q.trim()) params.set('q', filters.q.trim());
      if (filters.displayStatus) params.set('displayStatus', filters.displayStatus);
      return api.get(`/admin/trucks?${params}`);
    },
    placeholderData: (previous) => previous,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin'] });
  const dashboard = useDashboard();

  const save = useMutation({
    mutationFn: ({ id, body }) =>
      id ? api.patch(`/admin/trucks/${id}`, body) : api.post('/admin/trucks', body),
    onSuccess: (result, { id }) => {
      refresh();
      if (id) close();
      else setDialog({ type: 'key', truck: result.truck, deviceKey: result.deviceKey });
    },
  });
  const toggleDevice = useMutation({
    mutationFn: (truck) =>
      api.patch(`/admin/trucks/${truck.id}/device`, { isEnabled: !truck.device.isEnabled }),
    onSuccess: refresh,
  });
  const rotate = useMutation({
    mutationFn: (truck) => api.post(`/admin/trucks/${truck.id}/device/rotateKey`),
    onSuccess: ({ deviceKey }, truck) => setDialog({ type: 'key', truck, deviceKey }),
  });
  const retire = useMutation({
    mutationFn: (truck) => api.delete(`/admin/trucks/${truck.id}`),
    onSuccess: () => {
      refresh();
      close();
    },
  });

  const open = (type, truck) => {
    save.reset();
    rotate.reset();
    retire.reset();
    setDialog({ type, truck });
  };

  const columns = [
    {
      key: 'economicNumber',
      header: 'Número',
      render: (t) => (
        <span className="flex items-center gap-3">
          <span
            aria-hidden
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-container text-primary"
          >
            <MdLocalShipping className="size-5" />
          </span>
          <b>{t.economicNumber}</b>
        </span>
      ),
    },
    { key: 'plates', header: 'Placas' },
    {
      key: 'status',
      header: 'Estado',
      render: (t) => (
        <div className="flex flex-col items-start gap-1">
          <Badge status={t.displayStatus ?? 'idle'} />
          {t.openReports > 0 ? (
            <span className="inline-flex items-center gap-1 rounded-full bg-warning-container px-2.5 py-1 text-sm font-bold text-warning">
              <MdReportProblem aria-hidden className="size-4" />
              {t.openReports === 1
                ? '1 problema reportado'
                : `${t.openReports} problemas reportados`}
            </span>
          ) : null}
          {t.status !== 'active' ? (
            <span className="text-sm text-on-surface-variant">{TRUCK_STATUS_LABELS[t.status]}</span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'route',
      header: 'Ruta y chofer',
      render: (t) =>
        t.route ? `${t.route.name} · ${properName(t.driver?.fullName ?? '')}` : 'Sin ruta asignada',
    },
    {
      key: 'device',
      header: 'GPS',
      render: (t) =>
        t.device ? (
          <div className="flex flex-col">
            <span>
              {t.device.deviceUid} {t.device.isEnabled ? '' : '(deshabilitado)'}
            </span>
            <span className="text-sm text-on-surface-variant">
              Última señal: {timeAgo(t.device.lastSeenAt)}
            </span>
          </div>
        ) : (
          'Sin GPS'
        ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Acciones</span>,
      className: 'text-right',
      render: (t) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" icon={MdEdit} onClick={() => open('edit', t)}>
            Editar
          </Button>
          <Button variant="ghost" icon={MdKey} onClick={() => open('rotate', t)}>
            Nueva llave
          </Button>
          {t.device ? (
            <Button
              variant="ghost"
              onClick={() => toggleDevice.mutate(t)}
              loading={toggleDevice.isPending && toggleDevice.variables?.id === t.id}
            >
              {t.device.isEnabled ? 'Deshabilitar GPS' : 'Habilitar GPS'}
            </Button>
          ) : null}
          <Button variant="ghost" icon={MdDelete} onClick={() => open('retire', t)}>
            Dar de baja
          </Button>
        </div>
      ),
    },
  ];

  return (
    <section className="flex flex-col gap-4" aria-labelledby="trucks-title">
      <PageHeader
        id="trucks-title"
        title="Camiones"
        description="Flota, GPS de cada camión y su ruta de hoy."
        stats={[
          { label: 'Camiones', value: dashboard?.trucks?.total, icon: MdLocalShipping },
          { label: 'En ruta', value: dashboard?.trucks?.on_route, icon: MdRoute },
          {
            label: 'Sin señal',
            value: dashboard?.trucks?.no_signal,
            icon: MdSignalCellularConnectedNoInternet0Bar,
          },
        ]}
        action={
          <Button variant="secondary" icon={MdAdd} onClick={() => open('create')}>
            Registrar camión
          </Button>
        }
      />
      <DriverReports />
      <div className="grid gap-3 md:grid-cols-3">
        <FormField
          id="trucks-q"
          label="Buscar por número, placas, GPS, ruta o chofer"
          type="search"
          value={filters.q}
          onChange={setFilter('q')}
        />
        <FormField
          id="trucks-status"
          as="select"
          label="Estado"
          value={filters.displayStatus}
          onChange={setFilter('displayStatus')}
        >
          <option value="">Todos</option>
          <option value="on_route">En ruta</option>
          <option value="no_signal">Sin señal</option>
          <option value="idle">Detenido</option>
          <option value="out_of_service">Fuera de servicio</option>
        </FormField>
      </div>
      {toggleDevice.error ? (
        <p role="alert" className="rounded-control bg-danger-container p-3 text-danger">
          {toggleDevice.error.message}
        </p>
      ) : null}
      <DataTable
        caption="Camiones registrados"
        columns={columns}
        rows={trucks.data?.items}
        loading={trucks.isLoading}
        error={trucks.error}
        empty={{
          icon: MdLocalShipping,
          title: 'Aún no hay camiones',
          message: 'Registra el primero con su GPS.',
          actionLabel: 'Registrar camión',
          onAction: () => open('create'),
        }}
        page={trucks.data && { ...trucks.data, onPageChange: setPage }}
      />

      <Dialog
        open={dialog?.type === 'create' || dialog?.type === 'edit'}
        title={
          dialog?.type === 'edit' ? `Editar ${dialog.truck.economicNumber}` : 'Registrar camión'
        }
        onClose={close}
      >
        <TruckForm
          key={dialog?.truck?.id ?? 'new'}
          truck={dialog?.type === 'edit' ? dialog.truck : null}
          onSubmit={(body) => save.mutate({ id: dialog.truck?.id, body })}
          onCancel={close}
          saving={save.isPending}
          error={save.error}
        />
      </Dialog>

      <ConfirmDialog
        open={dialog?.type === 'rotate'}
        title="Generar una llave nueva"
        message={`El GPS de ${dialog?.truck?.economicNumber} dejará de funcionar hasta que le pongas la llave nueva.`}
        confirmLabel="Generar llave"
        danger
        loading={rotate.isPending}
        error={rotate.error}
        onConfirm={() => rotate.mutate(dialog.truck)}
        onCancel={close}
      />

      <ConfirmDialog
        open={dialog?.type === 'retire'}
        title="Dar de baja el camión"
        message={`${dialog?.truck?.economicNumber} ya no aparecerá en el panel y su GPS será rechazado. Su historial se conserva.`}
        confirmLabel="Dar de baja"
        danger
        loading={retire.isPending}
        error={retire.error}
        onConfirm={() => retire.mutate(dialog.truck)}
        onCancel={close}
      />

      <DeviceKeyDialog
        open={dialog?.type === 'key'}
        truck={dialog?.truck}
        deviceKey={dialog?.deviceKey}
        onClose={close}
      />
    </section>
  );
}
