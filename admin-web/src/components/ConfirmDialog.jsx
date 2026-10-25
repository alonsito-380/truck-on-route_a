import { useEffect, useId, useRef } from 'react';
import { Button } from './ui/Button';

/**
 * Modal for confirmations and short forms. Escape or Cancelar closes it; focus moves into the
 * dialog when it opens. Destructive actions use `danger` (plan.md, accessibility 7).
 */
export function Dialog({ open, title, onClose, children, footer }) {
  const titleId = useId();
  const panel = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    panel.current?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      previous?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="flex max-h-[90vh] w-full max-w-lg flex-col gap-4 overflow-y-auto rounded-card bg-surface p-6 shadow-lg"
      >
        <h2 id={titleId} className="text-xl font-bold">
          {title}
        </h2>
        {children}
        {footer ? <div className="flex justify-end gap-3">{footer}</div> : null}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  danger = false,
  loading = false,
  error,
  onConfirm,
  onCancel,
}) {
  return (
    <Dialog
      open={open}
      title={title}
      onClose={onCancel}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Cancelar
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-on-surface-variant">{message}</p>
      {error ? (
        <p role="alert" className="rounded-control bg-danger-container p-3 text-danger">
          {error.message}
        </p>
      ) : null}
    </Dialog>
  );
}
