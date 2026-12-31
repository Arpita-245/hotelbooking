import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BedDouble,
  CalendarCheck2,
  Edit3,
  Lock,
  Plus,
  Search,
  ShieldAlert,
  ToggleLeft,
  ToggleRight,
  Trash2,
  XCircle,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { PageLoader, TableSkeleton } from '../components/LoadingSkeleton';
import { RoomFormModal } from '../components/RoomFormModal';
import { RoomImage } from '../components/RoomImage';
import { AvailabilityBadge, StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { api, ApiClientError } from '../lib/api';
import { formatDateRange, formatShortDate } from '../lib/dates';
import { formatCurrency, formatCurrencyExact, pluralize } from '../lib/format';
import type {
  AdminStats,
  Booking,
  BookingStatus,
  Room,
  UpsertRoomPayload,
} from '../types/api';

type AdminTab = 'bookings' | 'rooms';

export function AdminPage() {
  const { user, loading: authLoading } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>('bookings');
  const [stats, setStats] = useState<AdminStats | null>(null);

  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState<string | null>(null);
  const bookingsReqRef = useRef(0);
  const bookingsAbortRef = useRef<AbortController | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<BookingStatus | ''>('');

  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [roomsError, setRoomsError] = useState<string | null>(null);
  const roomsReqRef = useRef(0);
  const roomsAbortRef = useRef<AbortController | null>(null);
  const successTimerRef = useRef<number | null>(null);

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [roomSaving, setRoomSaving] = useState(false);
  const [roomSaveError, setRoomSaveError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Room | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchTerm), 260);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  const isAdmin = user?.role === 'admin';

  const loadStats = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await api.getAdminStats();
      setStats(res.data);
    } catch {
      // Non-fatal; tabs surface primary errors
    }
  }, [isAdmin]);

  const loadBookings = useCallback(async () => {
    if (!isAdmin) return;
    bookingsAbortRef.current?.abort();
    const controller = new AbortController();
    bookingsAbortRef.current = controller;
    const reqId = ++bookingsReqRef.current;

    setBookingsLoading(true);
    setBookingsError(null);
    try {
      const res = await api.getAllBookings(
        {
          search: debouncedSearch || undefined,
          status: statusFilter || undefined,
        },
        controller.signal,
      );
      if (reqId === bookingsReqRef.current) {
        setBookings(res.data);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (reqId === bookingsReqRef.current) {
        setBookingsError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load hotel reservations.',
        );
      }
    } finally {
      if (reqId === bookingsReqRef.current) {
        setBookingsLoading(false);
      }
    }
  }, [isAdmin, debouncedSearch, statusFilter]);

  const loadRooms = useCallback(async () => {
    if (!isAdmin) return;
    roomsAbortRef.current?.abort();
    const controller = new AbortController();
    roomsAbortRef.current = controller;
    const reqId = ++roomsReqRef.current;

    setRoomsLoading(true);
    setRoomsError(null);
    try {
      const res = await api.getRooms({ includeUnavailable: true }, controller.signal);
      if (reqId === roomsReqRef.current) {
        setRooms(res.data);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (reqId === roomsReqRef.current) {
        setRoomsError(
          err instanceof ApiClientError
            ? err.message
            : 'Unable to load room inventory.',
        );
      }
    } finally {
      if (reqId === roomsReqRef.current) {
        setRoomsLoading(false);
      }
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void loadStats();
      void loadRooms();
    }
    return () => {
      roomsAbortRef.current?.abort();
    };
  }, [isAdmin, loadStats, loadRooms]);

  useEffect(() => {
    if (isAdmin) {
      void loadBookings();
    }
    return () => {
      bookingsAbortRef.current?.abort();
    };
  }, [isAdmin, loadBookings]);

  useEffect(() => {
    return () => {
      if (successTimerRef.current !== null) {
        window.clearTimeout(successTimerRef.current);
      }
    };
  }, []);

  const flashSuccess = (message: string) => {
    setActionSuccess(message);
    if (successTimerRef.current !== null) {
      window.clearTimeout(successTimerRef.current);
    }
    successTimerRef.current = window.setTimeout(() => {
      setActionSuccess((prev) => (prev === message ? null : prev));
      successTimerRef.current = null;
    }, 4000);
  };

  const handleCancelBooking = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setActionError(null);
    try {
      const res = await api.cancelBooking(cancelTarget.id);
      setBookings((prev) => prev.map((b) => (b.id === res.data.id ? res.data : b)));
      flashSuccess(`Booking ${res.data.referenceCode} has been cancelled.`);
      setCancelTarget(null);
      void loadStats();
    } catch (err) {
      setActionError(
        err instanceof ApiClientError ? err.message : 'Unable to cancel booking.',
      );
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  const handleSaveRoom = async (payload: UpsertRoomPayload) => {
    setRoomSaving(true);
    setRoomSaveError(null);
    setActionError(null);
    try {
      if (editingRoom) {
        const res = await api.updateRoom(editingRoom.id, payload);
        setRooms((prev) => prev.map((r) => (r.id === res.data.id ? res.data : r)));
        flashSuccess(`Updated "${res.data.name}".`);
      } else {
        const res = await api.createRoom(payload);
        setRooms((prev) => [res.data, ...prev]);
        flashSuccess(`Created "${res.data.name}".`);
      }
      setRoomModalOpen(false);
      setEditingRoom(null);
      void loadStats();
    } catch (err) {
      if (err instanceof ApiClientError) {
        const detailLines = err.details
          ? Object.entries(err.details)
              .flatMap(([field, msgs]) => msgs.map((m) => `${field}: ${m}`))
              .join(' ')
          : '';
        setRoomSaveError(detailLines ? `${err.message} ${detailLines}` : err.message);
      } else {
        setRoomSaveError('Unable to save room.');
      }
    } finally {
      setRoomSaving(false);
    }
  };

  const handleToggleAvailability = async (room: Room) => {
    setActionError(null);
    try {
      const res = await api.updateRoom(room.id, { isAvailable: !room.isAvailable });
      setRooms((prev) => prev.map((r) => (r.id === res.data.id ? res.data : r)));
      flashSuccess(
        `"${res.data.name}" is now ${res.data.isAvailable ? 'available for booking' : 'paused'}.`,
      );
      void loadStats();
    } catch (err) {
      setActionError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to update room availability.',
      );
    }
  };

  const handleDeleteRoom = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setActionError(null);
    try {
      await api.deleteRoom(deleteTarget.id);
      setRooms((prev) => prev.filter((r) => r.id !== deleteTarget.id));
      flashSuccess(`Deleted "${deleteTarget.name}".`);
      setDeleteTarget(null);
      void loadStats();
    } catch (err) {
      setActionError(
        err instanceof ApiClientError
          ? err.code === 'ROOM_HAS_BOOKINGS'
            ? `${err.message} Toggle availability off instead to pause new reservations.`
            : err.message
          : 'Unable to delete room.',
      );
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  if (authLoading) {
    return <PageLoader label="Verifying administrator session" />;
  }

  if (!user) {
    return (
      <div className="subpage-shell editorial-container">
        <div className="mx-auto max-w-lg border border-limestone bg-chalk p-7 text-center shadow-card sm:p-9">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center border border-bronze/70 bg-porcelain text-ocean">
            <Lock className="h-5 w-5" strokeWidth={1.5} />
          </div>
          <p className="editorial-eyebrow">Protected Console</p>
          <h1 className="mt-2 font-serif text-4xl text-ocean">Staff Sign In Required</h1>
          <p className="mt-3 text-sm leading-relaxed text-slateink">
            Accessing the property booking ledger and room inventory requires authorized
            administrator credentials.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link to="/login?next=/admin" className="btn-primary">
              Sign In to Console
            </Link>
            <Link to="/bookings" className="btn-secondary">
              Guest Lookup
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (user.role !== 'admin') {
    return (
      <div className="subpage-shell editorial-container">
        <div className="mx-auto max-w-lg border border-limestone bg-chalk p-7 text-center shadow-card sm:p-9">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center border border-cancelled-ink/30 bg-cancelled-bg text-cancelled-ink">
            <ShieldAlert className="h-5 w-5" strokeWidth={1.5} />
          </div>
          <p className="editorial-eyebrow">Access Restricted</p>
          <h1 className="mt-2 font-serif text-4xl text-ocean">Administrator Only</h1>
          <p className="mt-3 text-sm leading-relaxed text-slateink">
            Signed in as <strong>{user.email}</strong> (guest role). Only authorized
            Aurelia Grand staff may view the full bookings ledger or edit inventory.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link to="/bookings" className="btn-primary">
              View My Reservations
            </Link>
            <Link to="/rooms" className="btn-secondary">
              Browse Residences
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="subpage-shell">
      <div className="editorial-container space-y-8">
        <header className="flex flex-col gap-5 border-b border-limestone pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="editorial-eyebrow">Operations Ledger &middot; {user.fullName}</p>
            <h1 className="mt-2 font-serif text-4xl leading-[1.04] text-ocean sm:text-5xl">
              Management Console
            </h1>
            <p className="mt-2 text-sm text-slateink">
              Monitor guest reservations, confirmed revenue, and residence availability.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingRoom(null);
              setRoomSaveError(null);
              setActiveTab('rooms');
              setRoomModalOpen(true);
            }}
            className="btn-primary self-start sm:self-auto"
          >
            <Plus className="h-4 w-4" />
            Add Residence
          </button>
        </header>

        {actionSuccess && (
          <div
            role="status"
            className="border border-confirmed-ink/25 bg-confirmed-bg px-5 py-3.5 text-sm font-medium text-confirmed-ink"
          >
            {actionSuccess}
          </div>
        )}
        {actionError && (
          <ErrorBanner title="Action could not be completed" message={actionError} />
        )}

        {/* Restrained Architectural KPI Strip (clean grid separators across all breakpoints) */}
        <section
          aria-label="Property metrics"
          className="grid grid-cols-2 gap-px border border-limestone bg-limestone sm:grid-cols-3 lg:grid-cols-5"
        >
          {[
            { label: 'Total Rooms', value: stats ? String(stats.totalRooms) : '-' },
            { label: 'Available', value: stats ? String(stats.availableRooms) : '-' },
            { label: 'Confirmed', value: stats ? String(stats.confirmedBookings) : '-' },
            { label: 'Cancelled', value: stats ? String(stats.cancelledBookings) : '-' },
            {
              label: 'Confirmed Revenue',
              value: stats ? formatCurrency(stats.totalRevenue) : '-',
              ocean: true,
            },
          ].map((metric) => (
            <div
              key={metric.label}
              className={`p-4 sm:p-5 ${
                metric.ocean
                  ? 'col-span-2 bg-ocean text-porcelain sm:col-span-3 lg:col-span-1'
                  : 'bg-chalk text-ocean'
              }`}
            >
              <p
                className={`text-[11px] font-medium uppercase tracking-[0.14em] ${
                  metric.ocean ? 'text-sand/90' : 'text-slateink'
                }`}
              >
                {metric.label}
              </p>
              <p className="mt-2 font-serif text-3xl leading-none lining-nums tabular-nums sm:text-4xl">
                {metric.value}
              </p>
            </div>
          ))}
        </section>

        {/* Scrollable Tabs on Narrow Mobile */}
        <div
          role="tablist"
          aria-label="Management sections"
          className="no-scrollbar flex items-center gap-4 overflow-x-auto border-b border-limestone sm:gap-6"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'bookings'}
            onClick={() => setActiveTab('bookings')}
            className={`relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap py-3 text-[11px] font-medium uppercase tracking-[0.16em] transition-colors ${
              activeTab === 'bookings' ? 'text-ocean' : 'text-slateink hover:text-ocean'
            }`}
          >
            <CalendarCheck2 className="h-4 w-4 text-terracotta" strokeWidth={1.5} />
            Bookings ({bookings.length})
            {activeTab === 'bookings' && (
              <motion.span
                layoutId="admin-tab"
                transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                className="absolute inset-x-0 -bottom-px h-[2px] bg-ocean"
              />
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'rooms'}
            onClick={() => setActiveTab('rooms')}
            className={`relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap py-3 text-[11px] font-medium uppercase tracking-[0.16em] transition-colors ${
              activeTab === 'rooms' ? 'text-ocean' : 'text-slateink hover:text-ocean'
            }`}
          >
            <BedDouble className="h-4 w-4 text-terracotta" strokeWidth={1.5} />
            Rooms Inventory ({rooms.length})
            {activeTab === 'rooms' && (
              <motion.span
                layoutId="admin-tab"
                transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                className="absolute inset-x-0 -bottom-px h-[2px] bg-ocean"
              />
            )}
          </button>
        </div>

        {/* Bookings Panel */}
        {activeTab === 'bookings' && (
          <section className="space-y-5" role="tabpanel" aria-label="All bookings">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div className="relative w-full max-w-md">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-slateink"
                />
                <input
                  type="search"
                  aria-label="Search bookings by guest, email, reference, or room"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search reference, guest, email, or room..."
                  className="editorial-input-underline pl-6"
                />
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="admin-status-filter" className="sr-only">
                  Filter by status
                </label>
                <select
                  id="admin-status-filter"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as BookingStatus | '')}
                  className="editorial-input-underline w-auto min-w-[160px]"
                >
                  <option value="">All Statuses</option>
                  <option value="confirmed">Confirmed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>
            </div>

            {bookingsLoading ? (
              <TableSkeleton rows={6} />
            ) : bookingsError ? (
              <ErrorBanner
                title="Unable to load bookings"
                message={bookingsError}
                onRetry={() => void loadBookings()}
              />
            ) : bookings.length === 0 ? (
              <EmptyState
                title="No bookings match your filters"
                description="Clear the search term or select another booking status."
                action={
                  searchTerm || statusFilter ? (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchTerm('');
                        setStatusFilter('');
                      }}
                      className="btn-secondary"
                    >
                      Clear filters
                    </button>
                  ) : undefined
                }
              />
            ) : (
              <>
                <div className="hidden overflow-x-auto border border-limestone bg-chalk lg:block">
                  <table className="w-full min-w-[820px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-limestone bg-porcelain text-[11px] font-medium uppercase tracking-[0.14em] text-slateink">
                        <th className="px-3 py-3">ID / Reference</th>
                        <th className="px-3 py-3">Guest</th>
                        <th className="px-3 py-3">Residence</th>
                        <th className="px-3 py-3">Check-In / Out</th>
                        <th className="px-3 py-3 text-center">Guests</th>
                        <th className="px-3 py-3 text-center">Nights</th>
                        <th className="px-3 py-3 text-right">Total</th>
                        <th className="px-3 py-3">Status</th>
                        <th className="px-3 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-limestone">
                      {bookings.map((b) => (
                        <tr key={b.id} className="transition-colors hover:bg-porcelain/70">
                          <td className="px-3 py-3 align-top">
                            <p className="font-mono text-xs font-medium text-ocean tabular-nums">
                              {b.referenceCode}
                            </p>
                            <p className="mt-0.5 text-[11px] text-slateink tabular-nums">
                              ID #{b.id}
                            </p>
                          </td>
                          <td className="px-3 py-3 align-top">
                            <p className="font-medium text-ocean">{b.customerName}</p>
                            <p className="mt-0.5 text-xs text-slateink">{b.customerEmail}</p>
                          </td>
                          <td className="px-3 py-3 align-top">
                            <p className="font-medium text-ocean">{b.roomName}</p>
                            <p className="mt-0.5 text-xs text-slateink">{b.roomType}</p>
                          </td>
                          <td className="px-3 py-3 align-top text-xs tabular-nums">
                            <p className="font-medium text-ocean">
                              {formatShortDate(b.checkInDate)}
                            </p>
                            <p className="mt-0.5 text-slateink">
                              to {formatShortDate(b.checkOutDate)}
                            </p>
                          </td>
                          <td className="px-3 py-3 text-center align-top tabular-nums">
                            {b.guests}
                          </td>
                          <td className="px-3 py-3 text-center align-top tabular-nums">
                            {b.nights}
                          </td>
                          <td className="px-3 py-3 text-right align-top font-medium text-ocean tabular-nums">
                            {formatCurrencyExact(b.totalAmount)}
                          </td>
                          <td className="px-3 py-3 align-top">
                            <StatusBadge status={b.status} />
                          </td>
                          <td className="px-3 py-3 text-right align-top">
                            <div className="inline-flex items-center gap-2">
                              <Link
                                to={`/confirmation/${encodeURIComponent(b.referenceCode)}`}
                                state={{ booking: b }}
                                className="btn-sm border border-limestone text-ocean hover:border-ocean"
                              >
                                Folio
                              </Link>
                              {b.status === 'confirmed' && (
                                <button
                                  type="button"
                                  onClick={() => setCancelTarget(b)}
                                  className="btn-sm border border-cancelled-ink/30 text-cancelled-ink hover:bg-cancelled-bg"
                                >
                                  <XCircle className="h-3.5 w-3.5" strokeWidth={1.5} />
                                  Cancel
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="space-y-4 lg:hidden">
                  {bookings.map((b) => (
                    <article
                      key={b.id}
                      className="space-y-3 border border-limestone bg-chalk p-5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-mono text-xs font-medium text-ocean tabular-nums">
                            {b.referenceCode}
                          </p>
                          <p className="text-[11px] text-slateink tabular-nums">ID #{b.id}</p>
                        </div>
                        <StatusBadge status={b.status} />
                      </div>
                      <div>
                        <p className="font-serif text-2xl text-ocean">{b.roomName}</p>
                        <p className="text-xs text-slateink">{b.roomType}</p>
                      </div>
                      <dl className="grid grid-cols-2 gap-3 border-t border-limestone pt-3 text-xs">
                        <div>
                          <dt className="text-slateink">Guest</dt>
                          <dd className="font-medium text-ocean">{b.customerName}</dd>
                          <dd className="break-all text-slateink">{b.customerEmail}</dd>
                        </div>
                        <div>
                          <dt className="text-slateink">Dates</dt>
                          <dd className="font-medium text-ocean tabular-nums">
                            {formatDateRange(b.checkInDate, b.checkOutDate)}
                          </dd>
                          <dd className="text-slateink tabular-nums">
                            {pluralize(b.nights, 'night')} &middot; {pluralize(b.guests, 'guest')}
                          </dd>
                        </div>
                      </dl>
                      <div className="flex items-center justify-between border-t border-limestone pt-3">
                        <span className="font-serif text-2xl text-ocean lining-nums tabular-nums">
                          {formatCurrencyExact(b.totalAmount)}
                        </span>
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/confirmation/${encodeURIComponent(b.referenceCode)}`}
                            state={{ booking: b }}
                            className="btn-sm border border-ocean/30 text-ocean hover:bg-ocean hover:text-porcelain"
                          >
                            Folio
                          </Link>
                          {b.status === 'confirmed' && (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(b)}
                              className="btn-sm border border-cancelled-ink/30 text-cancelled-ink hover:bg-cancelled-bg"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </>
            )}
          </section>
        )}

        {/* Rooms Panel */}
        {activeTab === 'rooms' && (
          <section className="space-y-5" role="tabpanel" aria-label="Rooms inventory">
            {roomsLoading ? (
              <TableSkeleton rows={5} />
            ) : roomsError ? (
              <ErrorBanner
                title="Unable to load rooms"
                message={roomsError}
                onRetry={() => void loadRooms()}
              />
            ) : rooms.length === 0 ? (
              <EmptyState
                title="No rooms configured"
                description="Add your first residence to begin accepting guest reservations."
                action={
                  <button
                    type="button"
                    onClick={() => {
                      setEditingRoom(null);
                      setRoomModalOpen(true);
                    }}
                    className="btn-primary"
                  >
                    <Plus className="h-4 w-4" />
                    Add Residence
                  </button>
                }
              />
            ) : (
              <div className="divide-y divide-limestone border border-limestone bg-chalk">
                {rooms.map((room) => (
                  <article
                    key={room.id}
                    className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      <div className="w-full shrink-0 sm:w-40">
                        <RoomImage
                          src={room.imageUrl}
                          alt={room.name}
                          aspectClassName="aspect-[16/10]"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="editorial-eyebrow">{room.roomType}</span>
                          <AvailabilityBadge isAvailable={room.isAvailable} />
                        </div>
                        <h3 className="font-serif text-2xl text-ocean">{room.name}</h3>
                        <p className="text-sm text-slateink tabular-nums">
                          {formatCurrencyExact(room.pricePerNight)} / night &middot; Up to{' '}
                          {pluralize(room.maxGuests, 'guest')} &middot; ID #{room.id}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleToggleAvailability(room)}
                        className="btn-sm border border-limestone bg-porcelain text-ocean hover:border-ocean"
                      >
                        {room.isAvailable ? (
                          <ToggleRight className="h-4 w-4 text-confirmed-ink" strokeWidth={1.5} />
                        ) : (
                          <ToggleLeft className="h-4 w-4 text-slateink" strokeWidth={1.5} />
                        )}
                        {room.isAvailable ? 'Pause' : 'Enable'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingRoom(room);
                          setRoomSaveError(null);
                          setRoomModalOpen(true);
                        }}
                        className="btn-sm border border-limestone text-ocean hover:border-ocean"
                      >
                        <Edit3 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(room)}
                        aria-label={`Delete ${room.name}`}
                        className="btn-sm border border-cancelled-ink/30 text-cancelled-ink hover:bg-cancelled-bg"
                      >
                        <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                        Delete
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        <ConfirmModal
          open={Boolean(cancelTarget)}
          title="Cancel guest reservation?"
          description={
            cancelTarget
              ? `Cancel ${cancelTarget.referenceCode} for ${cancelTarget.customerName} (${cancelTarget.roomName}, ${formatDateRange(cancelTarget.checkInDate, cancelTarget.checkOutDate)})? This will immediately free those dates.`
              : ''
          }
          confirmLabel="Cancel Booking"
          cancelLabel="Keep Confirmed"
          loading={cancelling}
          onConfirm={() => void handleCancelBooking()}
          onClose={() => setCancelTarget(null)}
        />

        <ConfirmModal
          open={Boolean(deleteTarget)}
          title="Delete room from inventory?"
          description={
            deleteTarget
              ? `Permanently delete "${deleteTarget.name}"? Rooms referenced by existing bookings cannot be deleted. Pause availability instead.`
              : ''
          }
          confirmLabel="Delete Room"
          cancelLabel="Cancel"
          loading={deleting}
          onConfirm={() => void handleDeleteRoom()}
          onClose={() => setDeleteTarget(null)}
        />

        <RoomFormModal
          open={roomModalOpen}
          editingRoom={editingRoom}
          submitting={roomSaving}
          error={roomSaveError}
          onSubmit={handleSaveRoom}
          onClose={() => {
            setRoomModalOpen(false);
            setEditingRoom(null);
          }}
        />
      </div>
    </div>
  );
}
