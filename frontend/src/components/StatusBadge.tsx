import type { BookingStatus } from '../types/api';

interface StatusBadgeProps {
  status: BookingStatus;
  className?: string;
}

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const isConfirmed = status === 'confirmed';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.14em] ${
        isConfirmed
          ? 'bg-confirmed-bg text-confirmed-ink'
          : 'bg-cancelled-bg text-cancelled-ink'
      } ${className}`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${
          isConfirmed ? 'bg-confirmed-ink' : 'bg-cancelled-ink'
        }`}
      />
      {isConfirmed ? 'Confirmed' : 'Cancelled'}
    </span>
  );
}

export function AvailabilityBadge({ isAvailable }: { isAvailable: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-sm px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.14em] ${
        isAvailable
          ? 'bg-confirmed-bg text-confirmed-ink'
          : 'bg-stone-200 text-stone-700'
      }`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${
          isAvailable ? 'bg-confirmed-ink' : 'bg-stone-500'
        }`}
      />
      {isAvailable ? 'Available' : 'Paused'}
    </span>
  );
}
