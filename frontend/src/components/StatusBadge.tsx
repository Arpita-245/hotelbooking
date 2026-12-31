import type { BookingStatus } from '../types/api';

interface StatusBadgeProps {
  status: BookingStatus;
  className?: string;
}

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const isConfirmed = status === 'confirmed';
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.18em] ${
        isConfirmed
          ? 'bg-confirmed-bg text-confirmed-ink border border-confirmed-ink/15'
          : 'bg-cancelled-bg text-cancelled-ink border border-cancelled-ink/15'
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
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.18em] ${
        isAvailable
          ? 'bg-confirmed-bg text-confirmed-ink border border-confirmed-ink/15'
          : 'bg-sand text-slateink border border-limestone'
      }`}
    >
      <span
        aria-hidden="true"
        className={`h-1.5 w-1.5 rounded-full ${
          isAvailable ? 'bg-confirmed-ink' : 'bg-slateink'
        }`}
      />
      {isAvailable ? 'Available' : 'Paused'}
    </span>
  );
}
