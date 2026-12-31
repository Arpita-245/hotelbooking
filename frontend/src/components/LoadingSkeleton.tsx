export function RoomCardSkeleton() {
  return (
    <div className="border-b border-limestone pb-6">
      <div className="aspect-[16/10] animate-pulse bg-sand" />
      <div className="space-y-3 pt-5">
        <div className="h-3 w-20 animate-pulse bg-sand" />
        <div className="h-7 w-3/4 animate-pulse bg-sand" />
        <div className="space-y-2">
          <div className="h-3.5 w-full animate-pulse bg-sand/70" />
          <div className="h-3.5 w-4/5 animate-pulse bg-sand/70" />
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
      className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3"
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
      <div className="h-7 w-7 animate-spin rounded-full border border-limestone border-t-ocean" />
      <p className="text-[11px] uppercase tracking-[0.2em] text-slateink">{label}</p>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div
      role="status"
      aria-label="Loading records"
      className="divide-y divide-limestone border border-limestone bg-chalk"
    >
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="grid grid-cols-2 gap-4 px-5 py-4 sm:grid-cols-5">
          <div className="h-4 w-28 animate-pulse bg-sand" />
          <div className="h-4 w-36 animate-pulse bg-sand/70" />
          <div className="hidden h-4 w-24 animate-pulse bg-sand/70 sm:block" />
          <div className="hidden h-4 w-20 animate-pulse bg-sand sm:block" />
          <div className="hidden h-6 w-20 justify-self-end animate-pulse bg-sand/70 sm:block" />
        </div>
      ))}
    </div>
  );
}
