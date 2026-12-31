export function Skeleton({ className = 'h-4 w-full' }) {
  return <div className={`animate-pulse rounded bg-slate-200/70 ${className}`} />;
}

export function EventListSkeleton({ rows = 4 }) {
  return (
    <div className="divide-y divide-[#e2e5eb]">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-64 max-w-full" />
            <Skeleton className="h-3 w-40" />
          </div>
          <Skeleton className="h-8 w-28" />
        </div>
      ))}
    </div>
  );
}
