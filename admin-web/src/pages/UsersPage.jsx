import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import {
  MdAdd,
  MdAdminPanelSettings,
  MdBlock,
  MdCheckCircle,
  MdGroup,
  MdPeople,
} from 'react-icons/md';
import { ConfirmDialog, Dialog } from '../components/ConfirmDialog';
import { DataTable } from '../components/DataTable';
import { FormField } from '../components/FormField';
import { AdminForm } from '../components/users/AdminForm';
import { Button } from '../components/ui/Button';
import { PageHeader } from '../components/ui/PageHeader';
import { PersonAvatar } from '../components/ui/PersonAvatar';
import { useDashboard, useListTotal } from '../hooks/usePanelStats';
import { useSession } from '../hooks/useSession';
import { api } from '../services/api';
import { properName } from '../utils/format';

const PAGE_SIZE = 25;
const ROLES = { citizen: 'Ciudadano', driver: 'Chofer', admin: 'Administrador' };
const STATUSES = { active: 'Activa', disabled: 'Desactivada', deleted: 'Eliminada' };
// Account states as color chips (text + color, never color alone).
const STATUS_CHIPS = {
  active: 'bg-primary-container text-on-primary-container',
  disabled: 'bg-warning-container text-warning',
  deleted: 'bg-surface-variant text-neutral',
};

/** Usuarios (US9): filters, disable/enable, role change with confirmation and new admins. */
export default function UsersPage() {
  const queryClient = useQueryClient();
  const me = useSession((state) => state.user);
  const [filters, setFilters] = useState({ role: '', status: '', q: '' });
  const [page, setPage] = useState(1);
  // { type: 'create' | 'status' | 'role', user?, role? }
  const [dialog, setDialog] = useState(null);
  const close = () => setDialog(null);
  const totalUsers = useListTotal('/admin/users');
  const admins = useListTotal('/admin/users?role=admin');
  const dashboard = useDashboard();

  const params = new URLSearchParams({ page, pageSize: PAGE_SIZE });
  for (const [key, value] of Object.entries(filters))
    if (value.trim()) params.set(key, value.trim());
  const users = useQuery({
    queryKey: ['admin', 'users', page, filters],
    queryFn: () => api.get(`/admin/users?${params}`),
    placeholderData: (previous) => previous,
  });

  const save = useMutation({
    mutationFn: ({ id, body }) =>
      id ? api.patch(`/admin/users/${id}`, body) : api.post('/admin/users', body),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      close();
    },
  });

  const open = (next) => {
    save.reset();
    setDialog(next);
  };
  const setFilter = (key) => (event) => {
    setFilters((current) => ({ ...current, [key]: event.target.value }));
    setPage(1);
  };

  const columns = [
    {
      key: 'fullName',
      header: 'Nombre',
      render: (u) => (
        <span className="flex items-center gap-3">
          <PersonAvatar name={u.fullName ?? ''} />
          <b>{u.fullName ? properName(u.fullName) : 'Cuenta eliminada'}</b>
        </span>
      ),
    },
    { key: 'email', header: 'Correo', render: (u) => u.email ?? '—' },
    {
      key: 'role',
      header: 'Rol',
      render: (u) =>
        u.id === me?.id || u.status === 'deleted' ? (
          ROLES[u.role]
        ) : (
          <select
            aria-label={`Rol de ${u.fullName}`}
            value={u.role}
            onChange={(event) => open({ type: 'role', user: u, role: event.target.value })}
            className="min-h-11 rounded-control border border-outline bg-surface px-2"
          >
            {Object.entries(ROLES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        ),
    },
    {
      key: 'status',
      header: 'Cuenta',
      render: (u) => (
        <span
          className={`inline-flex rounded-full px-2.5 py-1 text-sm font-bold ${STATUS_CHIPS[u.status] ?? STATUS_CHIPS.deleted}`}
        >
          {STATUSES[u.status]}
          {u.route ? ` · ${u.route.name}` : ''}
        </span>
      ),
    },
    {
      key: 'actions',
      header: <span className="sr-only">Acciones</span>,
      className: 'text-right',
      render: (u) =>
        u.id === me?.id || u.status === 'deleted' ? null : (
          <Button
            variant="ghost"
            icon={u.status === 'active' ? MdBlock : MdCheckCircle}
            onClick={() => open({ type: 'status', user: u })}
          >
            {u.status === 'active' ? 'Desactivar' : 'Activar'}
          </Button>
        ),
    },
  ];

  const target = dialog?.user;
  const disabling = target?.status === 'active';

  return (
    <section className="flex flex-col gap-4" aria-labelledby="users-title">
      <PageHeader
        id="users-title"
        title="Usuarios"
        description="Cuentas de ciudadanos, choferes y administradores."
        stats={[
          { label: 'Cuentas', value: totalUsers, icon: MdGroup },
          { label: 'Ciudadanos', value: dashboard?.citizens, icon: MdPeople },
          { label: 'Administradores', value: admins, icon: MdAdminPanelSettings },
        ]}
        action={
          <Button variant="secondary" icon={MdAdd} onClick={() => open({ type: 'create' })}>
            Crear administrador
          </Button>
        }
      />
      <div className="grid gap-3 md:grid-cols-3">
        <FormField
          id="users-q"
          label="Buscar por nombre o correo"
          type="search"
          value={filters.q}
          onChange={setFilter('q')}
        />
        <FormField
          id="users-role"
          as="select"
          label="Rol"
          value={filters.role}
          onChange={setFilter('role')}
        >
          <option value="">Todos</option>
          {Object.entries(ROLES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </FormField>
        <FormField
          id="users-status"
          as="select"
          label="Cuenta"
          value={filters.status}
          onChange={setFilter('status')}
        >
          <option value="">Activas y desactivadas</option>
          {Object.entries(STATUSES).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </FormField>
      </div>
      <DataTable
        caption="Usuarios"
        columns={columns}
        rows={users.data?.items}
        loading={users.isLoading}
        error={users.error}
        empty={{
          icon: MdGroup,
          title: 'No encontramos usuarios',
          message: 'Prueba con otros filtros.',
        }}
        page={users.data && { ...users.data, onPageChange: setPage }}
      />

      <Dialog open={dialog?.type === 'create'} title="Crear administrador" onClose={close}>
        <AdminForm
          onSubmit={(body) => save.mutate({ body })}
          onCancel={close}
          saving={save.isPending}
          error={save.error}
        />
      </Dialog>

      <ConfirmDialog
        open={dialog?.type === 'status'}
        title={disabling ? 'Desactivar cuenta' : 'Activar cuenta'}
        message={
          disabling
            ? `${target?.fullName} ya no podrá entrar y se cerrarán todas sus sesiones.`
            : `${target?.fullName} podrá volver a entrar.`
        }
        confirmLabel={disabling ? 'Desactivar' : 'Activar'}
        danger={disabling}
        loading={save.isPending}
        error={save.error}
        onConfirm={() =>
          save.mutate({ id: target.id, body: { status: disabling ? 'disabled' : 'active' } })
        }
        onCancel={close}
      />

      <ConfirmDialog
        open={dialog?.type === 'role'}
        title="Cambiar rol"
        message={`${target?.fullName} pasará de ${ROLES[target?.role]} a ${ROLES[dialog?.role]}. Se cerrarán sus sesiones para aplicar los nuevos permisos.`}
        confirmLabel="Cambiar rol"
        loading={save.isPending}
        error={save.error}
        onConfirm={() => save.mutate({ id: target.id, body: { role: dialog.role } })}
        onCancel={close}
      />
    </section>
  );
}
