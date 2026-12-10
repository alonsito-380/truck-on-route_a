import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { MdHistory } from 'react-icons/md';
import { DataTable } from '../components/DataTable';
import { FormField } from '../components/FormField';
import { Button } from '../components/ui/Button';
import { api } from '../services/api';
import { PageHeader } from '../components/ui/PageHeader';
import { formatDateTime } from '../utils/format';

const PAGE_SIZE = 25;
const ROLE_LABELS = { admin: 'Administrador', driver: 'Chofer', citizen: 'Ciudadano' };
const EMPTY_FILTERS = { from: '', to: '', userId: '', action: '' };

/** Local date 'YYYY-MM-DD' → ISO instant at the start of that day (to: the next day). */
function dayStart(date, plusDays = 0) {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day + plusDays).toISOString();
}

function buildQuery(filters, page) {
  const params = new URLSearchParams({ page, pageSize: PAGE_SIZE });
  if (filters.from) params.set('from', dayStart(filters.from));
  if (filters.to) params.set('to', dayStart(filters.to, 1));
  if (filters.userId) params.set('userId', filters.userId);
  if (filters.action) params.set('action', filters.action);
  return params;
}

const describeDetails = (details) =>
  details
    ? Object.entries(details)
        .map(
          ([key, value]) => `${key}: ${typeof value === 'object' ? JSON.stringify(value) : value}`,
        )
        .join(' · ')
    : '—';

/** Read-only audit log, filterable by date, user and action. */
export default function AuditLogPage() {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const update = (field) => (event) => {
    setFilters((f) => ({ ...f, [field]: event.target.value }));
    setPage(1);
  };

  const actions = useQuery({
    queryKey: ['admin', 'auditLogs', 'actions'],
    queryFn: () => api.get('/admin/auditLogs/actions'),
  });
  const logs = useQuery({
    queryKey: ['admin', 'auditLogs', filters, page],
    queryFn: () => api.get(`/admin/auditLogs?${buildQuery(filters, page)}`),
    placeholderData: (previous) => previous,
  });

  const columns = [
    { key: 'createdAt', header: 'Fecha', render: (row) => formatDateTime(row.createdAt) },
    {
      key: 'user',
      header: 'Usuario',
      render: (row) =>
        row.user ? (
          <div className="flex flex-col">
            <span>{row.user.fullName ?? `Usuario ${row.user.id}`}</span>
            <span className="text-sm text-on-surface-variant">{ROLE_LABELS[row.user.role]}</span>
          </div>
        ) : (
          'Sistema'
        ),
    },
    { key: 'action', header: 'Acción', render: (row) => <code>{row.action}</code> },
    {
      key: 'entity',
      header: 'Elemento',
      render: (row) => (row.entityType ? `${row.entityType} ${row.entityId ?? ''}` : '—'),
    },
    {
      key: 'details',
      header: 'Detalles',
      className: 'max-w-md text-sm break-words',
      render: (row) => describeDetails(row.details),
    },
  ];

  return (
    <section className="flex flex-col gap-4" aria-labelledby="audit-title">
      <PageHeader
        id="audit-title"
        title="Auditoría"
        description="Quién cambió qué en el panel, y cuándo."
        stats={logs.data ? [{ label: 'Registros', value: logs.data.total, icon: MdHistory }] : []}
      />
      <form
        className="grid grid-cols-5 items-end gap-3 rounded-card bg-surface p-4"
        aria-label="Filtros"
        onSubmit={(event) => event.preventDefault()}
      >
        <FormField
          id="audit-from"
          label="Desde"
          type="date"
          value={filters.from}
          onChange={update('from')}
        />
        <FormField
          id="audit-to"
          label="Hasta"
          type="date"
          value={filters.to}
          onChange={update('to')}
        />
        <FormField
          id="audit-user"
          label="ID de usuario"
          type="number"
          min="1"
          value={filters.userId}
          onChange={update('userId')}
        />
        <FormField
          id="audit-action"
          label="Acción"
          as="select"
          value={filters.action}
          onChange={update('action')}
        >
          <option value="">Todas</option>
          {(actions.data ?? []).map((action) => (
            <option key={action} value={action}>
              {action}
            </option>
          ))}
        </FormField>
        <Button
          variant="secondary"
          onClick={() => {
            setFilters(EMPTY_FILTERS);
            setPage(1);
          }}
        >
          Limpiar filtros
        </Button>
      </form>
      <DataTable
        caption="Registro de auditoría"
        columns={columns}
        rows={logs.data?.items}
        loading={logs.isLoading}
        error={logs.error}
        empty={{ icon: MdHistory, title: 'No hay registros con esos filtros' }}
        page={logs.data && { ...logs.data, onPageChange: setPage }}
      />
    </section>
  );
}
