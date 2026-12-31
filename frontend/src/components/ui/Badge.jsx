const VARIANT_CLASSES = {
  open: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  closed: 'bg-rose-50 text-rose-800 border-rose-200',
  full: 'bg-amber-50 text-amber-800 border-amber-200',
  neutral: 'bg-slate-100 text-slate-700 border-slate-200',
  brand: 'bg-[#eef2f8] text-[#1b365d] border-[#cbd5e1]',
  info: 'bg-blue-50 text-blue-800 border-blue-200',
};

export function Badge({ variant = 'neutral', dot = false, children, className = '' }) {
  const styles = VARIANT_CLASSES[variant] || VARIANT_CLASSES.neutral;
  const dotColor =
    variant === 'open'
      ? 'bg-emerald-600'
      : variant === 'closed'
        ? 'bg-rose-600'
        : variant === 'full'
          ? 'bg-amber-600'
          : 'bg-slate-500';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-medium leading-4 tracking-wide ${styles} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />}
      {children}
    </span>
  );
}

export function EventStatusBadge({ event }) {
  if (!event) return null;
  if (!event.isOpen) {
    return (
      <Badge variant="closed" dot>
        Closed
      </Badge>
    );
  }
  if (event.isFull) {
    return (
      <Badge variant="full" dot>
        Full
      </Badge>
    );
  }
  return (
    <Badge variant="open" dot>
      Open
    </Badge>
  );
}
