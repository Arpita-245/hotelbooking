export function RoomCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-[20px] border border-limestone bg-chalk shadow-card">
      <div className="aspect-[16/10] animate-pulse bg-mist" />
      <div className="space-y-3 p-6">
        <div className="h-7 w-3/4 animate-pulse rounded-lg bg-mist" />
        <div className="space-y-2">
          <div className="h-3.5 w-full animate-pulse rounded bg-mist/80" />
          <div className="h-3.5 w-4/5 animate-pulse rounded bg-mist/80" />
        </div>
        <div className="flex items-center justify-between border-t border-limestone pt-4">
          <div className="h-6 w-20 animate-pulse rounded bg-mist" />
          <div className="h-8 w-24 animate-pulse rounded-lg bg-mist" />
        </div>
      </div>
    </div>
  );
}

export function RoomGridSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading residences"
      className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <RoomCardSkeleton key={idx} />
      ))}
    </div>
  );
}

export function PageLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      className="editorial-container flex min-h-[38vh] flex-col items-center justify-center gap-4 py-12 lg:py-16"
    >
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-mist border-t-teal" />
      <p className="text-xs font-medium text-slateink">{label}</p>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading records"
      className="divide-y divide-limestone overflow-hidden rounded-[20px] border border-limestone bg-chalk shadow-card"
    >
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="grid grid-cols-2 gap-4 px-5 py-4 sm:grid-cols-5">
          <div className="h-4 w-28 animate-pulse rounded bg-mist" />
          <div className="h-4 w-36 animate-pulse rounded bg-mist/80" />
          <div className="hidden h-4 w-24 animate-pulse rounded bg-mist/80 sm:block" />
          <div className="hidden h-4 w-20 animate-pulse rounded bg-mist sm:block" />
          <div className="hidden h-7 w-24 justify-self-end animate-pulse rounded-full bg-mist/80 sm:block" />
        </div>
      ))}
    </div>
  );
}
