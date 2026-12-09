const VARIANTS = {
  primary: 'bg-primary text-on-primary hover:opacity-90',
  secondary: 'border border-outline bg-surface-variant text-primary hover:bg-surface',
  danger: 'bg-danger text-surface hover:opacity-90',
  ghost: 'bg-transparent text-primary hover:bg-surface-variant',
};

/** Pill button with a verb as label. 44 px tall (desktop); `size="sm"` 36 px for dense tables. */
export function Button({
  children,
  variant = 'primary',
  icon: IconComponent,
  iconRight: IconRight,
  loading = false,
  disabled = false,
  type = 'button',
  size = 'md',
  className = '',
  ...props
}) {
  const inactive = disabled || loading;
  return (
    <button
      type={type}
      disabled={inactive}
      aria-busy={loading || undefined}
      className={`inline-flex items-center justify-center gap-2 rounded-full font-bold ${
        size === 'sm' ? 'min-h-9 px-3 text-sm' : 'min-h-11 px-5'
      } transition motion-reduce:transition-none ${
        VARIANTS[variant]
      } ${inactive ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'} ${className}`}
      {...props}
    >
      {IconComponent ? <IconComponent aria-hidden className="size-5" /> : null}
      {loading ? 'Cargando…' : children}
      {IconRight && !loading ? <IconRight aria-hidden className="size-5" /> : null}
    </button>
  );
}
