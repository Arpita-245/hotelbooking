import type { BookingStatus } from '../types/api';

interface StatusBadgeProps {
  status: BookingStatus;
  className?: string;
}

const STATUS_META: Record<BookingStatus, { label: string; wrap: string; dot: string }> = {
  confirmed: {
    label: 'Confirmed',
    wrap: 'bg-confirmed-bg text-confirmed-ink border border-confirmed-ink/15',
    dot: 'bg-confirmed-ink',
  },
  checked_in: {
    label: 'Checked In',
    wrap: 'bg-[#E6EEF4] text-ocean border border-ocean/20',
    dot: 'bg-ocean',
  },
  checked_out: {
    label: 'Checked Out',
    wrap: 'bg-sand text-slateink border border-bronze/40',
    dot: 'bg-slateink',
  },
  cancelled: {
    label: 'Cancelled',
    wrap: 'bg-cancelled-bg text-cancelled-ink border border-cancelled-ink/15',
    dot: 'bg-cancelled-ink',
  },
};

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const meta = STATUS_META[status] ?? STATUS_META.confirmed;
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.14em] ${meta.wrap} ${className}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function AvailabilityBadge({ isAvailable }: { isAvailable: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.14em] ${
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
