/**
 * Header of each panel screen: a card with the brand's green gradient, white title, one line
 * of description and 2–3 small indicators ({ label, value, icon }). `action` goes on the right.
 * The brand greens do not change with the theme, so it reads the same in light and dark mode.
 */
export function PageHeader({ id, title, description, stats = [], action }) {
  return (
    <header className="flex flex-wrap items-center gap-4 rounded-card bg-gradient-to-r from-brand-deep to-brand px-5 py-4 text-on-brand shadow-[var(--shadow-card)]">
      <div className="min-w-56 flex-1">
        <h1 id={id} className="text-2xl font-bold">
          {title}
        </h1>
        {description ? <p className="text-sm text-on-brand/90">{description}</p> : null}
      </div>
      {stats.length ? (
        <ul aria-label={`Resumen de ${title}`} className="flex flex-wrap gap-2">
          {stats.map(({ label, value, icon: StatIcon }) => (
            <li
              key={label}
              className="flex min-w-28 items-center gap-2 rounded-control bg-white/15 px-3 py-1.5 ring-1 ring-white/20"
            >
              {StatIcon ? <StatIcon aria-hidden className="size-5 shrink-0 opacity-90" /> : null}
              <span className="flex flex-col leading-tight">
                <span className="text-lg font-bold">{value ?? '—'}</span>
                <span className="text-xs text-on-brand/90">{label}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : null}
      {action ? <div className="shrink-0">{action}</div> : null}
    </header>
  );
}
