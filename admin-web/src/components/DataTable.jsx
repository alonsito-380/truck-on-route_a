import { MdChevronLeft, MdChevronRight, MdInbox } from 'react-icons/md';
import { Button } from './ui/Button';
import { EmptyState } from './ui/EmptyState';

/**
 * Table for the admin lists. columns: [{ key, header, render?(row), className? }].
 * Shows loading, error and empty states, and pagination when `page` is given
 * ({ page, pageSize, total, onPageChange }).
 */
export function DataTable({
  columns,
  rows,
  rowKey = (row) => row.id,
  loading = false,
  error = null,
  empty = { title: 'Todavía no hay registros' },
  onRowClick,
  selectedKey,
  page,
  caption,
}) {
  if (loading) {
    return (
      <div
        role="status"
        aria-label="Cargando"
        className="flex flex-col gap-2 rounded-card bg-surface p-4 shadow-[var(--shadow-card)]"
      >
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-12 animate-pulse rounded-control bg-surface-variant" />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <p role="alert" className="rounded-card bg-danger-container p-6 text-danger">
        {error.message ?? 'No pudimos cargar la información. Intenta de nuevo.'}
      </p>
    );
  }
  if (!rows?.length) return <EmptyState icon={MdInbox} {...empty} />;

  const pages = page ? Math.max(1, Math.ceil(page.total / page.pageSize)) : 1;
  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto rounded-card bg-surface shadow-[var(--shadow-card)]">
        <table className="w-full border-collapse text-left">
          {caption ? <caption className="sr-only">{caption}</caption> : null}
          <thead>
            <tr className="border-b border-divider bg-surface-variant/60 text-xs uppercase tracking-wide text-on-surface-variant">
              {columns.map((column) => (
                <th key={column.key} scope="col" className={`px-4 py-3 ${column.className ?? ''}`}>
                  {column.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const key = rowKey(row);
              const selected = selectedKey !== undefined && key === selectedKey;
              return (
                <tr
                  key={key}
                  onClick={onRowClick ? () => onRowClick(row) : undefined}
                  aria-selected={onRowClick ? selected : undefined}
                  className={`border-b border-divider transition-colors last:border-0 hover:bg-primary-container/40 motion-reduce:transition-none ${
                    onRowClick ? 'cursor-pointer' : ''
                  } ${selected ? 'bg-primary-container' : ''}`}
                >
                  {columns.map((column) => (
                    <td key={column.key} className={`px-4 py-3 ${column.className ?? ''}`}>
                      {column.render ? column.render(row) : row[column.key]}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {page && pages > 1 ? (
        <nav aria-label="Paginación" className="flex items-center justify-end gap-3">
          <span className="text-sm text-on-surface-variant">
            Página {page.page} de {pages} · {page.total} registros
          </span>
          <Button
            variant="secondary"
            icon={MdChevronLeft}
            disabled={page.page <= 1}
            onClick={() => page.onPageChange(page.page - 1)}
          >
            Anterior
          </Button>
          <Button
            variant="secondary"
            icon={MdChevronRight}
            disabled={page.page >= pages}
            onClick={() => page.onPageChange(page.page + 1)}
          >
            Siguiente
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
