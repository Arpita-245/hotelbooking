import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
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

  // Bookings state
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(false);
  const [bookingsError, setBookingsError] = useState<string | null>(null);
  const bookingsReqRef = useRef(0);
  const bookingsAbortRef = useRef<AbortController | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<BookingStatus | ''>('');

  // Rooms state
  const [rooms, setRooms] = useState<Room[]>([]);
  const [roomsLoading, setRoomsLoading] = useState(false);
  const [roomsError, setRoomsError] = useState<string | null>(null);

  // Action feedback
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Modals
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
      // Non-fatal; individual tabs surface primary errors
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
    setRoomsLoading(true);
    setRoomsError(null);
    try {
      const res = await api.getRooms({ includeUnavailable: true });
      setRooms(res.data);
    } catch (err) {
      setRoomsError(
        err instanceof ApiClientError
          ? err.message
          : 'Unable to load room inventory.',
      );
    } finally {
      setRoomsLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void loadStats();
      void loadRooms();
    }
  }, [isAdmin, loadStats, loadRooms]);

  useEffect(() => {
    if (isAdmin) {
      void loadBookings();
    }
    return () => {
      bookingsAbortRef.current?.abort();
    };
  }, [isAdmin, loadBookings]);

  const flashSuccess = (message: string) => {
    setActionSuccess(message);
    window.setTimeout(() => setActionSuccess((prev) => (prev === message ? null : prev)), 4000);
  };

  const handleCancelBooking = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setActionError(null);
    try {
      const res = await api.cancelBooking(cancelTarget.id);
      setBookings((prev) =>
        prev.map((b) => (b.id === res.data.id ? res.data : b)),
      );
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
      setRoomSaveError(
        err instanceof ApiClientError ? err.message : 'Unable to save room.',
      );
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
    return <PageLoader label="Verifying administrator session…" />;
  }

  if (!user) {
    return (
      <div className="editorial-container py-16 lg:py-24">
        <div className="mx-auto max-w-lg rounded-sm border border-stoneborder bg-white p-8 text-center shadow-card sm:p-10">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full border border-brass/50 bg-alabaster text-brass-text">
            <Lock className="h-5 w-5" strokeWidth={1.6} />
          </div>
          <p className="editorial-eyebrow">Protected Console</p>
          <h1 className="mt-2 font-serif text-3xl text-espresso">Staff Sign In Required</h1>
          <p className="mt-3 text-sm leading-relaxed text-mutedstone">
            Viewing all hotel bookings and managing room inventory requires an authorized
            administrator account.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link to="/login?next=/admin" className="btn-primary">
              Sign In to Management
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
      <div className="editorial-container py-16 lg:py-24">
        <div className="mx-auto max-w-lg rounded-sm border border-stoneborder bg-white p-8 text-center shadow-card sm:p-10">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-cancelled-ink">
            <ShieldAlert className="h-5 w-5" strokeWidth={1.6} />
          </div>
          <p className="editorial-eyebrow">Access Restricted</p>
          <h1 className="mt-2 font-serif text-3xl text-espresso">Administrator Only</h1>
          <p className="mt-3 text-sm leading-relaxed text-mutedstone">
            You are signed in as <strong>{user.email}</strong> (guest role). Only authorized
            Aurelia Grand staff may view the full bookings ledger or edit room inventory.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link to="/bookings" className="btn-primary">
              View My Reservations
            </Link>
            <Link to="/rooms" className="btn-secondary">
              Browse Rooms
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="py-10 lg:py-14">
      <div className="editorial-container space-y-10">
        {/* Header */}
        <header className="flex flex-col gap-5 border-b border-stoneborder pb-7 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="editorial-eyebrow">Staff Administration &middot; {user.fullName}</p>
            <h1 className="mt-2 font-serif text-4xl text-espresso">Management Console</h1>
            <p className="mt-2 text-sm text-mutedstone">
              Review all guest reservations, monitor confirmed revenue, and curate room
              inventory.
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
            Add New Room
          </button>
        </header>

        {/* Feedback Banners */}
        {actionSuccess && (
          <div
            role="status"
            className="rounded-sm border border-emerald-200 bg-confirmed-bg px-5 py-3.5 text-sm font-medium text-confirmed-ink"
          >
            {actionSuccess}
          </div>
        )}
        {actionError && (
          <ErrorBanner
            title="Action could not be completed"
            message={actionError}
          />
        )}

        {/* KPI Summary Row */}
        <section aria-label="Property metrics" className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
          {[
            { label: 'Total Rooms', value: stats ? String(stats.totalRooms) : '—' },
            { label: 'Available', value: stats ? String(stats.availableRooms) : '—' },
            { label: 'Confirmed Bookings', value: stats ? String(stats.confirmedBookings) : '—' },
            { label: 'Cancelled', value: stats ? String(stats.cancelledBookings) : '—' },
            {
              label: 'Confirmed Revenue',
              value: stats ? formatCurrency(stats.totalRevenue) : '—',
              accent: true,
            },
          ].map((metric) => (
            <div
              key={metric.label}
              className={`rounded-sm border p-5 ${
                metric.accent
                  ? 'col-span-2 border-brass/50 bg-espresso text-alabaster md:col-span-1'
                  : 'border-stoneborder bg-white text-espresso'
              }`}
            >
              <p
                className={`text-[11px] font-medium uppercase tracking-[0.14em] ${
                  metric.accent ? 'text-[#E6CFA6]' : 'text-mutedstone'
                }`}
              >
                {metric.label}
              </p>
              <p className="mt-2 font-serif text-3xl tabular-nums">{metric.value}</p>
            </div>
          ))}
        </section>

        {/* Tabs */}
        <div
          role="tablist"
          aria-label="Management sections"
          className="flex items-center gap-2 border-b border-stoneborder"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'bookings'}
            onClick={() => setActiveTab('bookings')}
            className={`relative inline-flex items-center gap-2 px-5 py-3 text-xs font-medium uppercase tracking-[0.16em] transition-colors ${
              activeTab === 'bookings' ? 'text-espresso' : 'text-mutedstone hover:text-espresso'
            }`}
          >
            <CalendarCheck2 className="h-4 w-4 text-brass" />
            Bookings ({bookings.length})
            {activeTab === 'bookings' && (
              <span className="absolute inset-x-0 bottom-0 h-0.5 bg-brass" />
            )}
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'rooms'}
            onClick={() => setActiveTab('rooms')}
            className={`relative inline-flex items-center gap-2 px-5 py-3 text-xs font-medium uppercase tracking-[0.16em] transition-colors ${
              activeTab === 'rooms' ? 'text-espresso' : 'text-mutedstone hover:text-espresso'
            }`}
          >
            <BedDouble className="h-4 w-4 text-brass" />
            Rooms Inventory ({rooms.length})
            {activeTab === 'rooms' && (
              <span className="absolute inset-x-0 bottom-0 h-0.5 bg-brass" />
            )}
          </button>
        </div>

        {/* Tab Panel: Bookings */}
        {activeTab === 'bookings' && (
          <section className="space-y-5" role="tabpanel" aria-label="All bookings">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative w-full max-w-md">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-500"
                />
                <input
                  type="search"
                  aria-label="Search bookings by guest, email, reference, or room"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search reference, guest, email, or room…"
                  className="editorial-input pl-9"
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
                  className="editorial-input w-auto min-w-[160px]"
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
                description="Try clearing the search query or selecting a different booking status."
                action={
                  (searchTerm || statusFilter) ? (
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
                {/* Desktop & Tablet Table */}
                <div className="hidden overflow-x-auto rounded-sm border border-stoneborder bg-white md:block">
                  <table className="w-full min-w-[940px] border-collapse text-left text-sm">
                    <thead>
                      <tr className="border-b border-stoneborder bg-alabaster text-[11px] font-medium uppercase tracking-[0.14em] text-mutedstone">
                        <th className="px-4 py-3.5">ID / Reference</th>
                        <th className="px-4 py-3.5">Guest</th>
                        <th className="px-4 py-3.5">Room Details</th>
                        <th className="px-4 py-3.5">Check-In / Out</th>
                        <th className="px-4 py-3.5 text-center">Guests</th>
                        <th className="px-4 py-3.5 text-center">Nights</th>
                        <th className="px-4 py-3.5 text-right">Total</th>
                        <th className="px-4 py-3.5">Status</th>
                        <th className="px-4 py-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stoneborder">
                      {bookings.map((b) => (
                        <tr key={b.id} className="transition-colors hover:bg-alabaster/60">
                          <td className="px-4 py-4 align-top">
                            <p className="font-mono text-xs font-medium text-espresso tabular-nums">
                              {b.referenceCode}
                            </p>
                            <p className="mt-0.5 text-[11px] text-mutedstone tabular-nums">
                              ID #{b.id}
                            </p>
                          </td>
                          <td className="px-4 py-4 align-top">
                            <p className="font-medium text-espresso">{b.customerName}</p>
                            <p className="mt-0.5 text-xs text-mutedstone">{b.customerEmail}</p>
                          </td>
                          <td className="px-4 py-4 align-top">
                            <p className="font-medium text-espresso">{b.roomName}</p>
                            <p className="mt-0.5 text-xs text-mutedstone">{b.roomType}</p>
                          </td>
                          <td className="px-4 py-4 align-top text-xs tabular-nums">
                            <p className="font-medium text-espresso">
                              {formatShortDate(b.checkInDate)}
                            </p>
                            <p className="mt-0.5 text-mutedstone">
                              to {formatShortDate(b.checkOutDate)}
                            </p>
                          </td>
                          <td className="px-4 py-4 text-center align-top tabular-nums">
                            {b.guests}
                          </td>
                          <td className="px-4 py-4 text-center align-top tabular-nums">
                            {b.nights}
                          </td>
                          <td className="px-4 py-4 text-right align-top font-medium text-espresso tabular-nums">
                            {formatCurrencyExact(b.totalAmount)}
                          </td>
                          <td className="px-4 py-4 align-top">
                            <StatusBadge status={b.status} />
                          </td>
                          <td className="px-4 py-4 text-right align-top">
                            <div className="inline-flex items-center gap-2">
                              <Link
                                to={`/confirmation/${encodeURIComponent(b.referenceCode)}`}
                                state={{ booking: b }}
                                className="text-xs font-medium text-brass-text underline underline-offset-4 hover:text-espresso"
                              >
                                View
                              </Link>
                              {b.status === 'confirmed' && (
                                <button
                                  type="button"
                                  onClick={() => setCancelTarget(b)}
                                  className="inline-flex items-center gap-1 rounded-sm border border-rose-200 px-2.5 py-1 text-[11px] font-medium uppercase tracking-[0.1em] text-cancelled-ink transition-colors hover:bg-cancelled-bg"
                                >
                                  <XCircle className="h-3 w-3" />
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

                {/* Mobile Cards */}
                <div className="space-y-4 md:hidden">
                  {bookings.map((b) => (
                    <article
                      key={b.id}
                      className="space-y-3 rounded-sm border border-stoneborder bg-white p-5"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="font-mono text-xs font-medium text-espresso tabular-nums">
                            {b.referenceCode}
                          </p>
                          <p className="text-[11px] text-mutedstone tabular-nums">ID #{b.id}</p>
                        </div>
                        <StatusBadge status={b.status} />
                      </div>
                      <div>
                        <p className="font-serif text-lg text-espresso">{b.roomName}</p>
                        <p className="text-xs text-mutedstone">{b.roomType}</p>
                      </div>
                      <dl className="grid grid-cols-2 gap-3 border-t border-stoneborder pt-3 text-xs">
                        <div>
                          <dt className="text-mutedstone">Guest</dt>
                          <dd className="font-medium text-espresso">{b.customerName}</dd>
                          <dd className="break-all text-mutedstone">{b.customerEmail}</dd>
                        </div>
                        <div>
                          <dt className="text-mutedstone">Dates</dt>
                          <dd className="font-medium text-espresso tabular-nums">
                            {formatDateRange(b.checkInDate, b.checkOutDate)}
                          </dd>
                          <dd className="text-mutedstone tabular-nums">
                            {pluralize(b.nights, 'night')} &middot; {pluralize(b.guests, 'guest')}
                          </dd>
                        </div>
                      </dl>
                      <div className="flex items-center justify-between border-t border-stoneborder pt-3">
                        <span className="font-serif text-xl text-espresso tabular-nums">
                          {formatCurrencyExact(b.totalAmount)}
                        </span>
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/confirmation/${encodeURIComponent(b.referenceCode)}`}
                            state={{ booking: b }}
                            className="btn-secondary px-3 py-1.5 text-[11px]"
                          >
                            View
                          </Link>
                          {b.status === 'confirmed' && (
                            <button
                              type="button"
                              onClick={() => setCancelTarget(b)}
                              className="rounded-sm border border-rose-200 px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.1em] text-cancelled-ink"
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

        {/* Tab Panel: Rooms Inventory */}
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
                description="Add your first accommodation to begin accepting guest reservations."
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
                    Add New Room
                  </button>
                }
              />
            ) : (
              <div className="divide-y divide-stoneborder rounded-sm border border-stoneborder bg-white">
                {rooms.map((room) => (
                  <article
                    key={room.id}
                    className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                      <div className="w-full shrink-0 sm:w-36">
                        <RoomImage
                          src={room.imageUrl}
                          alt={room.name}
                          aspectClassName="aspect-[16/10]"
                          className="rounded-sm"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="editorial-eyebrow">{room.roomType}</span>
                          <AvailabilityBadge isAvailable={room.isAvailable} />
                        </div>
                        <h3 className="font-serif text-xl text-espresso">{room.name}</h3>
                        <p className="text-sm text-mutedstone tabular-nums">
                          {formatCurrencyExact(room.pricePerNight)} / night &middot; Up to{' '}
                          {pluralize(room.maxGuests, 'guest')} &middot; ID #{room.id}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleToggleAvailability(room)}
                        className="inline-flex items-center gap-1.5 rounded-sm border border-stoneborder bg-alabaster px-3 py-2 text-[11px] font-medium uppercase tracking-[0.12em] text-espresso transition-colors hover:border-brass"
                      >
                        {room.isAvailable ? (
                          <ToggleRight className="h-4 w-4 text-confirmed-ink" />
                        ) : (
                          <ToggleLeft className="h-4 w-4 text-stone-500" />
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
                        className="inline-flex items-center gap-1.5 rounded-sm border border-stoneborder px-3 py-2 text-[11px] font-medium uppercase tracking-[0.12em] text-espresso transition-colors hover:border-espresso"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(room)}
                        aria-label={`Delete ${room.name}`}
                        className="inline-flex items-center gap-1.5 rounded-sm border border-rose-200 px-3 py-2 text-[11px] font-medium uppercase tracking-[0.12em] text-cancelled-ink transition-colors hover:bg-cancelled-bg"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* Modals */}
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
              ? `Permanently delete "${deleteTarget.name}"? Rooms referenced by existing bookings cannot be deleted — toggle availability off instead.`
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
