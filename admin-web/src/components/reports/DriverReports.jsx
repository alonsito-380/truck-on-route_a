import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MdBlock, MdCarRepair, MdCheck, MdMoreHoriz, MdReportProblem } from 'react-icons/md';
import { api } from '../../services/api';
import { REPORTS_KEY, useOpenReports } from '../../hooks/useOpenReports';
import { properName, timeAgo } from '../../utils/format';

const REPORT_KINDS = {
  breakdown: { label: 'Camión descompuesto', icon: MdCarRepair },
  road_closed: { label: 'Calle cerrada', icon: MdBlock },
  other: { label: 'Otro problema', icon: MdMoreHoriz },
};

/** Notice of the Inicio page: one row per open report, with "Marcar como atendido". */
export function DriverReports({ now }) {
  const queryClient = useQueryClient();
  const reports = useOpenReports();
  const resolve = useMutation({
    mutationFn: (id) => api.post(`/admin/reports/${id}/resolve`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: REPORTS_KEY });
      queryClient.invalidateQueries({ queryKey: ['admin', 'dashboard'] });
      queryClient.invalidateQueries({ queryKey: ['admin', 'trucks'] });
    },
  });
  const items = reports.data?.items ?? [];
  if (items.length === 0) return null;

  return (
    <section
      aria-labelledby="reports-title"
      role="status"
      className="flex flex-col gap-3 rounded-card border-2 border-warning/40 bg-warning-container p-4"
    >
      <h2 id="reports-title" className="flex items-center gap-2 text-lg font-bold text-warning">
        <MdReportProblem aria-hidden className="size-6" />
        {items.length === 1
          ? 'Un chofer reportó un problema'
          : `${items.length} problemas reportados por choferes`}
      </h2>
      <ul className="flex flex-col gap-2">
        {items.map((report) => {
          const kind = REPORT_KINDS[report.kind] ?? REPORT_KINDS.other;
          const KindIcon = kind.icon;
          return (
            <li
              key={report.id}
              className="flex flex-wrap items-center gap-3 rounded-control bg-surface p-3"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-warning-container text-warning">
                <KindIcon aria-hidden className="size-5" />
              </span>
              <div className="min-w-48 flex-1">
                <p className="font-bold">
                  {kind.label}
                  {report.truck ? ` · Camión ${report.truck.economicNumber}` : ''}
                </p>
                <p className="text-sm text-on-surface-variant">
                  {[
                    properName(report.driver?.fullName),
                    report.route?.name,
                    timeAgo(report.createdAt, now),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
                {report.comment ? <p className="mt-1">“{report.comment}”</p> : null}
              </div>
              <button
                type="button"
                onClick={() => resolve.mutate(report.id)}
                disabled={resolve.isPending}
                className="flex min-h-11 items-center gap-2 rounded-full border-2 border-primary px-4 font-bold text-primary hover:bg-primary-container disabled:opacity-50"
              >
                <MdCheck aria-hidden className="size-5" />
                Marcar como atendido
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
