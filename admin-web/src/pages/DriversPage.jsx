import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  MdAdd,
  MdAltRoute,
  MdBlock,
  MdCheckCircle,
  MdEdit,
  MdPeople,
  MdPersonPin,
} from 'react-icons/md';
import { ConfirmDialog, Dialog } from '../components/ConfirmDialog';
import { DataTable } from '../components/DataTable';
import { DriverForm } from '../components/drivers/DriverForm';
import { FormField } from '../components/FormField';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { PersonAvatar } from '../components/ui/PersonAvatar';
import { useDashboard, useListTotal } from '../hooks/usePanelStats';
import { api } from '../services/api';
import { properName } from '../utils/format';

const PAGE_SIZE = 25;

export default function DriversPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState(null); // { type: 'create' | 'edit' | 'status', driver? }
  const close = () => setDialog(null);
  const totalDrivers = useListTotal('/admin/drivers');
  const activeDrivers = useListTotal('/admin/drivers?status=active');
  const dashboard = useDashboard();

  const params = new URLSearchParams({ page, pageSize: PAGE_SIZE });
  if (search.trim()) params.set('q', search.trim());
  const drivers = useQuery({
    queryKey: ['admin', 'drivers', page, search.trim()],
    queryFn: () => api.get(`/admin/drivers?${params}`),
    placeholderData: (previous) => previous,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin'] });

  const save = useMutation({
    mutationFn: ({ id, body }) =>
      id ? api.patch(`/admin/drivers/${id}`, body) : api.post('/admin/drivers', body),
    onSuccess: () => {
      refresh();
      close();
    },
  });

  const open = (type, driver) => {
    save.reset();
    setDialog({ type, driver });
  };

  const columns = [
    {
      key: 'fullName',
      header: 'Nombre',
      render: (d) => (
        <span className="flex items-center gap-3">
          <PersonAvatar name={d.fullName} />
          <b>{properName(d.fullName)}</b>
        </span>
      ),
    },
    { key: 'email', header: 'Correo' },
    { key: 'phone', header: 'Teléfono', render: (d) => d.phone ?? '—' },
    {
      key: 'workStatus',
      header: 'Estado',
      render: (d) => (
        <div className="flex flex-col items-start gap-1">
          <Badge status={d.workStatus} detail={d.route?.name} />
          {d.status === 'disabled' ? (
            <span className="text-sm text-danger">Cuenta desactivada</span>
          ) : null}
        </div>
      ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Acciones</span>,
      className: 'text-right',
      render: (d) => (
        <div className="flex justify-end gap-1">
          <Button variant="ghost" icon={MdEdit} onClick={() => open('edit', d)}>
            Editar
          </Button>
          <Button
            variant="ghost"
            icon={d.status === 'active' ? MdBlock : MdCheckCircle}
            onClick={() => open('status', d)}
          >
            {d.status === 'active' ? 'Desactivar' : 'Activar'}
          </Button>
        </div>
      ),
    },
  ];

  const disabling = dialog?.driver?.status === 'active';

  return (
    <section className="flex flex-col gap-4" aria-labelledby="drivers-title">
      <PageHeader
        id="drivers-title"
        title="Choferes"
        description="Cuentas de los choferes y la ruta que manejan hoy."
        stats={[
          { label: 'Choferes', value: totalDrivers, icon: MdPeople },
          { label: 'Activos', value: activeDrivers, icon: MdCheckCircle },
          { label: 'Con ruta', value: dashboard?.activeAssignments, icon: MdAltRoute },
        ]}
        action={
          <Button variant="secondary" icon={MdAdd} onClick={() => open('create')}>
            Registrar chofer
          </Button>
        }
      />
      <div className="max-w-sm">
        <FormField
          id="drivers-search"
          label="Buscar por nombre o correo"
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
      </div>
      <DataTable
        caption="Choferes"
        columns={columns}
        rows={drivers.data?.items}
        loading={drivers.isLoading}
        error={drivers.error}
        empty={{
          icon: MdPersonPin,
          title: search ? 'No encontramos choferes' : 'Aún no hay choferes',
          message: search
            ? 'Prueba con otro nombre.'
            : 'Registra al primero para asignarle una ruta.',
        }}
        page={drivers.data && { ...drivers.data, onPageChange: setPage }}
      />

      <Dialog
        open={dialog?.type === 'create' || dialog?.type === 'edit'}
        title={dialog?.type === 'edit' ? `Editar a ${dialog.driver.fullName}` : 'Registrar chofer'}
        onClose={close}
      >
        <DriverForm
          key={dialog?.driver?.id ?? 'new'}
          driver={dialog?.type === 'edit' ? dialog.driver : null}
          onSubmit={(body) => save.mutate({ id: dialog.driver?.id, body })}
          onCancel={close}
          saving={save.isPending}
          error={save.error}
        />
      </Dialog>

      <ConfirmDialog
        open={dialog?.type === 'status'}
        title={disabling ? 'Desactivar chofer' : 'Activar chofer'}
        message={
          disabling
            ? `${dialog?.driver?.fullName} ya no podrá entrar a la app y se cerrarán sus sesiones.`
            : `${dialog?.driver?.fullName} podrá volver a entrar a la app.`
        }
        confirmLabel={disabling ? 'Desactivar' : 'Activar'}
        danger={disabling}
        loading={save.isPending}
        error={save.error}
        onConfirm={() =>
          save.mutate({
            id: dialog.driver.id,
            body: { status: disabling ? 'disabled' : 'active' },
          })
        }
        onCancel={close}
      />
    </section>
  );
}
