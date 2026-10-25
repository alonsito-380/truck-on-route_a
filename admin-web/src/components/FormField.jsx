import { MdErrorOutline } from 'react-icons/md';

const CONTROL =
  'min-h-11 w-full rounded-control bg-surface px-3 text-base text-on-surface disabled:opacity-60';

/**
 * Label above, control, and the error below in danger with an icon (plan.md, accessibility 1).
 * `as` picks the control: input (default), select or textarea. `error` usually comes from the
 * `fields` of an API error.
 */
export function FormField({ id, label, error, hint, as = 'input', children, ...controlProps }) {
  const Control = as;
  const describedBy = [hint ? `${id}-hint` : null, error ? `${id}-error` : null]
    .filter(Boolean)
    .join(' ');
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="font-bold">
        {label}
      </label>
      <Control
        id={id}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy || undefined}
        className={`${CONTROL} ${as === 'textarea' ? 'py-2' : ''} ${
          error ? 'border-2 border-danger' : 'border border-outline'
        }`}
        {...controlProps}
      >
        {children}
      </Control>
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-on-surface-variant">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="flex items-center gap-1 text-sm text-danger">
          <MdErrorOutline aria-hidden className="size-4 shrink-0" />
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Message for the whole form (an API error without `fields`). */
export function FormError({ error }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-control bg-danger-container p-3 text-danger">
      {error.message ?? String(error)}
    </p>
  );
}
