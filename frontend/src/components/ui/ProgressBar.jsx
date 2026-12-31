export function ProgressBar({ value = 0, tone = 'brand', height = 'h-1.5' }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const fillColor =
    tone === 'closed'
      ? 'bg-slate-400'
      : tone === 'full'
        ? 'bg-amber-600'
        : tone === 'open'
          ? 'bg-emerald-600'
          : 'bg-[#1b365d]';

  return (
    <div className={`w-full overflow-hidden rounded-full bg-slate-100 ${height}`}>
      <div
        className={`h-full rounded-full transition-all duration-300 ${fillColor}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
