import { useState } from 'react';
import { Check, Copy, Printer, XCircle } from 'lucide-react';
import { formatDateRange, formatDisplayDate, formatTimestamp } from '../lib/dates';
import { formatCurrencyExact, pluralize } from '../lib/format';
import type { Booking } from '../types/api';
import { RoomImage } from './RoomImage';
import { StatusBadge } from './StatusBadge';

interface BookingReceiptProps {
  booking: Booking;
  onRequestCancel?: () => void;
  showPrint?: boolean;
  cancelling?: boolean;
}

export function BookingReceipt({
  booking,
  onRequestCancel,
  showPrint = true,
  cancelling = false,
}: BookingReceiptProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(booking.referenceCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard unavailable in restricted browser context
    }
  };

  return (
    <article className="print-receipt overflow-hidden rounded-sm border border-stoneborder bg-white shadow-card">
      {/* Receipt Header */}
      <div className="flex flex-col gap-5 border-b border-stoneborder bg-alabaster/70 px-6 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div>
          <p className="editorial-eyebrow">Aurelia Grand Hotel &middot; Reservation Record</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h2 className="font-serif text-2xl tracking-wide text-espresso tabular-nums sm:text-3xl">
              {booking.referenceCode}
            </h2>
            <button
              type="button"
              onClick={() => void handleCopy()}
              aria-label="Copy reservation reference code"
              className="no-print inline-flex items-center gap-1.5 rounded-sm border border-stoneborder bg-white px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.12em] text-mutedstone transition-colors hover:border-brass hover:text-espresso"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-confirmed-ink" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy
                </>
              )}
            </button>
          </div>
          <p className="mt-1.5 text-xs text-mutedstone tabular-nums">
            Issued {formatTimestamp(booking.createdAt)} &middot; Booking ID #{booking.id}
          </p>
        </div>

        <StatusBadge status={booking.status} className="self-start sm:self-center" />
      </div>

      {/* Main Content */}
      <div className="grid grid-cols-1 gap-8 p-6 sm:p-8 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <RoomImage
            src={booking.roomImageUrl}
            alt={booking.roomName}
            aspectClassName="aspect-[16/10]"
            className="rounded-sm"
          />
          <div className="mt-4">
            <p className="editorial-eyebrow">{booking.roomType}</p>
            <h3 className="mt-1 font-serif text-xl text-espresso">{booking.roomName}</h3>
            <p className="mt-1 text-sm text-mutedstone tabular-nums">
              {formatDateRange(booking.checkInDate, booking.checkOutDate)} &middot;{' '}
              {pluralize(booking.nights, 'night')}
            </p>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-7">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-5 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-mutedstone">
                Primary Guest
              </dt>
              <dd className="mt-1 font-medium text-espresso">{booking.customerName}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-mutedstone">
                Confirmation Email
              </dt>
              <dd className="mt-1 break-all text-espresso">{booking.customerEmail}</dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-mutedstone">
                Check-In
              </dt>
              <dd className="mt-1 font-medium text-espresso tabular-nums">
                {formatDisplayDate(booking.checkInDate)}
              </dd>
              <dd className="text-xs text-mutedstone">From 3:00 PM</dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-mutedstone">
                Check-Out
              </dt>
              <dd className="mt-1 font-medium text-espresso tabular-nums">
                {formatDisplayDate(booking.checkOutDate)}
              </dd>
              <dd className="text-xs text-mutedstone">Until 11:00 AM</dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-mutedstone">
                Guests
              </dt>
              <dd className="mt-1 font-medium text-espresso tabular-nums">
                {pluralize(booking.guests, 'Guest')}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-mutedstone">
                Nightly Rate
              </dt>
              <dd className="mt-1 font-medium text-espresso tabular-nums">
                {formatCurrencyExact(booking.pricePerNightSnapshot)} / night
              </dd>
            </div>
          </dl>

          {booking.specialRequests && (
            <div className="rounded-sm border border-stoneborder bg-alabaster px-4 py-3.5 text-sm">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-mutedstone">
                Special Requests
              </p>
              <p className="mt-1 text-espresso">{booking.specialRequests}</p>
            </div>
          )}

          {/* Total Breakdown */}
          <div className="border-t border-stoneborder pt-5">
            <div className="flex items-center justify-between text-sm text-mutedstone">
              <span className="tabular-nums">
                {formatCurrencyExact(booking.pricePerNightSnapshot)} &times;{' '}
                {pluralize(booking.nights, 'night')}
              </span>
              <span className="tabular-nums">{formatCurrencyExact(booking.totalAmount)}</span>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-xs font-medium uppercase tracking-[0.16em] text-espresso">
                {booking.status === 'cancelled' ? 'Original Stay Total' : 'Total Stay Amount'}
              </span>
              <span
                className={`font-serif text-3xl tabular-nums ${
                  booking.status === 'cancelled' ? 'text-mutedstone line-through' : 'text-espresso'
                }`}
              >
                {formatCurrencyExact(booking.totalAmount)}
              </span>
            </div>
          </div>

          {/* Actions */}
          {(showPrint || (onRequestCancel && booking.status === 'confirmed')) && (
            <div className="no-print flex flex-wrap items-center gap-3 border-t border-stoneborder pt-5">
              {showPrint && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-secondary px-5 py-2.5"
                >
                  <Printer className="h-4 w-4" />
                  Print Receipt
                </button>
              )}
              {onRequestCancel && booking.status === 'confirmed' && (
                <button
                  type="button"
                  onClick={onRequestCancel}
                  disabled={cancelling}
                  className="inline-flex items-center gap-2 rounded-sm border border-rose-300 bg-white px-5 py-2.5 text-xs font-medium uppercase tracking-[0.14em] text-cancelled-ink transition-colors hover:bg-cancelled-bg disabled:opacity-50"
                >
                  <XCircle className="h-4 w-4" />
                  Cancel Reservation
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
