import { Button } from './Button';

export function EmptyState({ icon: IconComponent, title, message, actionLabel, onAction }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-card bg-surface p-8 text-center">
      {IconComponent ? (
        <span className="flex size-16 items-center justify-center rounded-full bg-surface-variant">
          <IconComponent aria-hidden className="size-8 text-neutral" />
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
