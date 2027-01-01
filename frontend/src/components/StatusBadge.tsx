import type { BookingStatus } from '../types/api';

interface StatusBadgeProps {
  status: BookingStatus;
  compact?: boolean;
  className?: string;
}

const STATUS_META: Record<BookingStatus, { label: string; wrap: string; dot: string }> = {
  confirmed: {
    label: 'Confirmed',
    wrap: 'bg-confirmed-bg text-confirmed-ink border border-confirmed-ink/20',
    dot: 'bg-confirmed-ink',
  },
  checked_in: {
    label: 'Checked in',
    wrap: 'bg-teal-soft text-teal-text border border-teal/25',
    dot: 'bg-teal',
  },
  checked_out: {
    label: 'Completed',
    wrap: 'bg-mist text-slateink border border-limestone',
    dot: 'bg-slateink',
  },
  cancelled: {
    label: 'Cancelled',
    wrap: 'bg-cancelled-bg text-cancelled-ink border border-cancelled-ink/20',
    dot: 'bg-cancelled-ink',
  },
};

export function StatusBadge({ status, compact = false, className = '' }: StatusBadgeProps) {
  const meta = STATUS_META[status] ?? STATUS_META.confirmed;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-semibold ${
        compact ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-1 text-xs'
      } ${meta.wrap} ${className}`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
      {meta.label}
    </span>
  );
}

export function AvailabilityBadge({ isAvailable }: { isAvailable: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
        isAvailable
          ? 'bg-confirmed-bg text-confirmed-ink border border-confirmed-ink/20'
          : 'bg-mist text-slateink border border-limestone'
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
