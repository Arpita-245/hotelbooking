import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Pencil, Printer, XCircle } from 'lucide-react';
import { formatDateRange, formatDisplayDate, formatTimestamp } from '../lib/dates';
import { formatCurrencyExact, pluralize } from '../lib/format';
import type { Booking } from '../types/api';
import { BrandLogo } from './BrandLogo';
import { RoomImage } from './RoomImage';
import { StatusBadge } from './StatusBadge';

interface BookingReceiptProps {
  booking: Booking;
  onRequestModify?: () => void;
  onRequestCancel?: () => void;
  showPrint?: boolean;
  cancelling?: boolean;
}

/**
 * Tactile hotel reservation folio receipt crafted with ocean header band,
 * perforated limestone divider, chalk paper texture, and print-ready CSS.
 */
export function BookingReceipt({
  booking,
  onRequestModify,
  onRequestCancel,
  showPrint = true,
  cancelling = false,
}: BookingReceiptProps) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const handleCopy = async () => {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(booking.referenceCode);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2200);
    } catch {
      setCopyError(true);
    }
  };

  return (
    <article className="print-receipt folio-paper overflow-hidden border border-limestone shadow-editorial">
      {/* Top Ocean Architectural Band */}
      <div className="flex flex-col gap-4 bg-ocean px-5 py-6 text-porcelain sm:flex-row sm:items-center sm:justify-between sm:px-7 lg:px-8">
        <BrandLogo tone="white" sizeClassName="h-[32px] sm:h-[40px]" />
        <div className="flex flex-wrap items-center gap-4 sm:justify-end">
          <div className="sm:text-right">
            <p className="text-[11px] uppercase tracking-[0.18em] text-sand/90">
              Official Reservation Folio
            </p>
            <p className="mt-1 text-xs text-porcelain/75 tabular-nums">
              Issued {formatTimestamp(booking.createdAt)} &middot; ID #{booking.id}
            </p>
          </div>
        </div>
      </div>

      {/* Reference Strip */}
      <div className="flex flex-col gap-4 border-b border-dashed border-bronze/60 bg-chalk px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7 lg:px-8">
        <div className="min-w-0">
          <p className="editorial-eyebrow">Reference Code</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-3">
            <h2 className="break-all font-mono text-lg font-medium tracking-[0.06em] text-ocean lining-nums tabular-nums sm:text-2xl sm:tracking-[0.1em] lg:text-3xl">
              {booking.referenceCode}
            </h2>
            <button
              type="button"
              onClick={() => void handleCopy()}
              aria-label={
                copied ? 'Reservation reference code copied' : 'Copy reservation reference code'
              }
              className="no-print inline-flex items-center gap-1.5 border border-bronze/70 bg-porcelain px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-slateink transition-colors hover:border-ocean hover:text-ocean"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-confirmed-ink" aria-hidden="true" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  Copy
                </>
              )}
            </button>
            {copyError && (
              <span role="status" className="no-print text-[11px] text-terracotta-text">
                Clipboard unavailable; copy code manually.
              </span>
            )}
          </div>
        </div>

        <StatusBadge status={booking.status} className="self-start sm:self-center" />
      </div>

      {/* Folio Body */}
      <div className="grid grid-cols-1 gap-7 p-5 sm:p-7 lg:grid-cols-12 lg:p-8">
        <div className="lg:col-span-5">
          <RoomImage
            src={booking.roomImageUrl}
            alt={booking.roomName}
            aspectClassName="aspect-[16/10]"
          />
          <div className="mt-4">
            <p className="editorial-eyebrow">{booking.roomType}</p>
            <h3 className="mt-1 font-serif text-3xl leading-tight text-ocean">
              {booking.roomName}
            </h3>
            <p className="mt-1.5 text-sm text-slateink tabular-nums">
              {formatDateRange(booking.checkInDate, booking.checkOutDate)} &middot;{' '}
              {pluralize(booking.nights, 'night')}
            </p>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-7">
          <dl className="grid grid-cols-1 gap-x-8 gap-y-5 text-sm sm:grid-cols-2">
            <div className="border-b border-limestone/80 pb-3">
              <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-slateink">
                Primary Guest
              </dt>
              <dd className="mt-1 font-medium text-ocean">{booking.customerName}</dd>
            </div>
            <div className="border-b border-limestone/80 pb-3">
              <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-slateink">
                Confirmation Email
              </dt>
              <dd className="mt-1 break-all text-ocean">{booking.customerEmail}</dd>
            </div>
            <div className="border-b border-limestone/80 pb-3">
              <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-slateink">
                Check-In
              </dt>
              <dd className="mt-1 font-medium text-ocean tabular-nums">
                {formatDisplayDate(booking.checkInDate)}
              </dd>
              <dd className="text-xs text-slateink">From 3:00 PM</dd>
            </div>
            <div className="border-b border-limestone/80 pb-3">
              <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-slateink">
                Check-Out
              </dt>
              <dd className="mt-1 font-medium text-ocean tabular-nums">
                {formatDisplayDate(booking.checkOutDate)}
              </dd>
              <dd className="text-xs text-slateink">Until 11:00 AM</dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-slateink">
                Guests
              </dt>
              <dd className="mt-1 font-medium text-ocean tabular-nums">
                {pluralize(booking.guests, 'Guest')}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] font-medium uppercase tracking-[0.14em] text-slateink">
                Nightly Rate Snapshot
              </dt>
              <dd className="mt-1 font-medium text-ocean tabular-nums">
                {formatCurrencyExact(booking.pricePerNightSnapshot)} / night
              </dd>
            </div>
          </dl>

          {booking.specialRequests && (
            <div className="border-l-2 border-bronze bg-porcelain px-4 py-3 text-sm">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-slateink">
                Special Requests
              </p>
              <p className="mt-1 text-ocean">{booking.specialRequests}</p>
            </div>
          )}

          {/* Perforated Total Section */}
          <div className="border-t border-dashed border-bronze/60 pt-5">
            <div className="flex items-center justify-between text-sm text-slateink">
              <span className="tabular-nums">
                {formatCurrencyExact(booking.pricePerNightSnapshot)} &times;{' '}
                {pluralize(booking.nights, 'night')}
              </span>
              <span className="tabular-nums">{formatCurrencyExact(booking.totalAmount)}</span>
            </div>
            <div className="mt-3 flex items-baseline justify-between gap-4">
              <span className="text-[11px] font-medium uppercase tracking-[0.16em] text-ocean">
                {booking.status === 'cancelled' ? 'Original Stay Total' : 'Total Stay Amount'}
              </span>
              <span
                className={`font-serif text-3xl lining-nums tabular-nums sm:text-4xl ${
                  booking.status === 'cancelled' ? 'text-slateink line-through' : 'text-ocean'
                }`}
              >
                {formatCurrencyExact(booking.totalAmount)}
              </span>
            </div>
          </div>

          {(showPrint ||
            ((onRequestModify || onRequestCancel) && booking.status === 'confirmed')) && (
            <div className="no-print flex flex-wrap items-center gap-3 border-t border-limestone pt-5">
              {showPrint && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="btn-secondary px-5 py-2.5"
                >
                  <Printer className="h-4 w-4" aria-hidden="true" />
                  Print Folio
                </button>
              )}
              {onRequestModify && booking.status === 'confirmed' && (
                <button
                  type="button"
                  onClick={onRequestModify}
                  disabled={cancelling}
                  className="btn-accent px-5 py-2.5"
                >
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  Modify Stay
                </button>
              )}
              {onRequestCancel && booking.status === 'confirmed' && (
                <button
                  type="button"
                  onClick={onRequestCancel}
                  disabled={cancelling}
                  className="inline-flex items-center gap-2 border border-cancelled-ink/35 bg-chalk px-5 py-2.5 text-[11px] font-medium uppercase tracking-[0.16em] text-cancelled-ink transition-colors hover:bg-cancelled-bg disabled:opacity-50"
                >
                  <XCircle className="h-4 w-4" aria-hidden="true" />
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
