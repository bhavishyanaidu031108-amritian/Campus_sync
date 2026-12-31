export function MetricStat({ label, value, hint, icon: Icon }) {
  return (
    <div className="surface-card flex flex-col justify-between px-4 py-4">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        {Icon && <Icon className="h-4 w-4 text-slate-400" strokeWidth={1.75} />}
      </div>
      <div className="mt-2 flex items-baseline gap-2">
        <span className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
          {value}
        </span>
      </div>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
