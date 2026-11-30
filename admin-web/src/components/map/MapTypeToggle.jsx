import { MdMap, MdSatellite } from 'react-icons/md';

/** Segmented "Mapa | Satélite" switch drawn over the top-left corner of every map. */
export function MapTypeToggle({ satellite, onChange }) {
  const option = (active, label, Icon, value) => (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => onChange(value)}
      className={`flex min-h-10 items-center gap-1.5 rounded-control px-3 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        active ? 'bg-primary text-on-primary' : 'text-on-surface hover:bg-surface-variant'
      }`}
    >
      <Icon aria-hidden="true" className="size-5" />
      {label}
    </button>
  );
  return (
    <div
      role="group"
      aria-label="Tipo de mapa"
      className="absolute left-3 top-3 z-10 flex gap-1 rounded-card bg-surface p-1 shadow-lg ring-1 ring-outline/40"
    >
      {option(!satellite, 'Mapa', MdMap, false)}
      {option(satellite, 'Satélite', MdSatellite, true)}
    </div>
  );
}
