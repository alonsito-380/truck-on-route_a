const TONES = {
  primary: 'bg-primary-container text-on-primary-container',
  warning: 'bg-warning-container text-warning',
  neutral: 'bg-surface-variant text-on-surface-variant',
};

/** Indicator card for the home: icon, big number, label and a short detail. */
export function StatCard({ icon: IconComponent, label, value, detail, tone = 'neutral', loading }) {
  return (
    <div className="flex h-full items-start gap-4 rounded-card bg-surface p-5 shadow-[var(--shadow-card)]">
      <span
        className={`flex size-12 shrink-0 items-center justify-center rounded-control ${TONES[tone]}`}
      >
        <IconComponent aria-hidden className="size-6" />
      </span>
      <div className="flex min-w-0 flex-col">
        <span className="text-sm font-bold text-on-surface-variant">{label}</span>
        {loading || value === undefined ? (
          <span
            className="mt-1 h-9 w-16 animate-pulse rounded bg-surface-variant"
            aria-label="Cargando"
          />
        ) : (
          <span className="text-3xl font-bold tabular-nums text-on-surface">{value}</span>
        )}
        {detail ? <span className="text-sm text-on-surface-variant">{detail}</span> : null}
      </div>
    </div>
  );
}
