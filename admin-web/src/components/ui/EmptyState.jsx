import { Button } from './Button';

/** `tone="brand"`: soft light green background and a bigger green icon (empty main areas). */
export function EmptyState({
  icon: IconComponent,
  title,
  message,
  actionLabel,
  onAction,
  tone = 'neutral',
}) {
  const brand = tone === 'brand';
  return (
    <div
      className={`flex flex-col items-center gap-3 rounded-card text-center ${
        brand ? 'bg-primary-container/60 px-8 py-12' : 'bg-surface p-8'
      }`}
    >
      {IconComponent ? (
        <span
          className={`flex items-center justify-center rounded-full ${
            brand ? 'size-24 bg-surface text-primary' : 'size-16 bg-surface-variant text-neutral'
          }`}
        >
          <IconComponent aria-hidden className={brand ? 'size-12' : 'size-8'} />
        </span>
      ) : null}
      <h2 className="text-lg font-bold">{title}</h2>
      {message ? <p className="text-on-surface-variant">{message}</p> : null}
      {actionLabel ? (
        <Button variant="secondary" onClick={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </div>
  );
}
