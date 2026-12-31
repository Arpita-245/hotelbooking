export function RoomCardSkeleton() {
  return (
    <div className="overflow-hidden border border-stoneborder bg-white">
      <div className="aspect-[16/10] animate-pulse bg-stone-200" />
      <div className="space-y-4 p-6">
        <div className="h-3 w-20 animate-pulse rounded-sm bg-stone-200" />
        <div className="h-6 w-3/4 animate-pulse rounded-sm bg-stone-200" />
        <div className="space-y-2">
          <div className="h-3.5 w-full animate-pulse rounded-sm bg-stone-100" />
          <div className="h-3.5 w-5/6 animate-pulse rounded-sm bg-stone-100" />
        </div>
        <div className="flex items-center justify-between border-t border-stoneborder pt-4">
          <div className="h-5 w-24 animate-pulse rounded-sm bg-stone-200" />
          <div className="h-9 w-28 animate-pulse rounded-sm bg-stone-200" />
        </div>
      </div>
    </div>
  );
}

export function RoomGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading suites and rooms"
      className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <RoomCardSkeleton key={idx} />
      ))}
    </div>
  );
}

export function PageLoader({ label = 'Loading…' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      className="editorial-container flex min-h-[50vh] flex-col items-center justify-center gap-4 py-24"
    >
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-stoneborder border-t-brass" />
      <p className="text-xs uppercase tracking-[0.2em] text-mutedstone">{label}</p>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading records" className="divide-y divide-stoneborder border border-stoneborder bg-white">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="grid grid-cols-2 gap-4 px-5 py-4 sm:grid-cols-5">
          <div className="h-4 w-28 animate-pulse rounded-sm bg-stone-200" />
          <div className="h-4 w-36 animate-pulse rounded-sm bg-stone-100" />
          <div className="hidden h-4 w-24 animate-pulse rounded-sm bg-stone-100 sm:block" />
          <div className="hidden h-4 w-20 animate-pulse rounded-sm bg-stone-200 sm:block" />
          <div className="hidden h-6 w-20 justify-self-end animate-pulse rounded-sm bg-stone-100 sm:block" />
        </div>
      ))}
    </div>
  );
}
