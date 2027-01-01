import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  BedDouble,
  CalendarCheck2,
  Download,
  ExternalLink,
  History,
  Lock,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  Power,
  Search,
  ShieldAlert,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { EmptyState } from '../components/EmptyState';
import { ErrorBanner } from '../components/ErrorBanner';
import { PageLoader, TableSkeleton } from '../components/LoadingSkeleton';
import { ModifyBookingModal } from '../components/ModifyBookingModal';
import { RoomFormModal } from '../components/RoomFormModal';
import { RoomImage } from '../components/RoomImage';
import { AvailabilityBadge, StatusBadge } from '../components/StatusBadge';
import { useAuth } from '../context/AuthContext';
import { useRealtimeEvents } from '../hooks/useRealtimeEvents';
import { api, ApiClientError } from '../lib/api';
import { formatDateRange, formatTimestamp, todayISO } from '../lib/dates';
import { formatCurrency, formatCurrencyExact, pluralize } from '../lib/format';
import type {
  AdminCustomer,
  AdminStats,
  AuditLogEntry,
  Booking,
  BookingStatus,
  Room,
  UpsertRoomPayload,
} from '../types/api';

type AdminTab = 'bookings' | 'rooms' | 'customers' | 'audit';
type SortField = 'createdAt' | 'checkInDate' | 'totalAmount' | 'status';

const VALID_BOOKING_STATUSES: readonly BookingStatus[] = [
  'confirmed',
  'checked_in',
  'checked_out',
  'cancelled',
];

const ADMIN_TABS: readonly AdminTab[] = ['bookings', 'rooms', 'customers', 'audit'] as const;

function parseStatusFilter(value: string): BookingStatus | '' {
  return VALID_BOOKING_STATUSES.includes(value as BookingStatus) ? (value as BookingStatus) : '';
}

function sortRoomsByRate(list: Room[]): Room[] {
  return [...list].sort((a, b) => a.pricePerNight - b.pricePerNight || a.id - b.id);
}

export function AdminPage() {
  const { user, loading: authLoading } = useAuth();

  const [activeTab, setActiveTab] = useState<AdminTab>('bookings');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [statsError, setStatsError] = useState<string | null>(null);
  const [exportingCsv, setExportingCsv] = useState(false);
  const [togglingRoomId, setTogglingRoomId] = useState<number | null>(null);
  const sseTimerRef = useRef<number | null>(null);
  const sseEventsRef = useRef<Set<string>>(new Set());

  // Bookings state (server-side search, filter, sort, pagination)
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bookingsTotal, setBookingsTotal] = useState(0);
  const [bookingsPage, setBookingsPage] = useState(1);
  const [bookingsTotalPages, setBookingsTotalPages] = useState(1);
  const [sortBy, setSortBy] = useState<SortField>('createdAt');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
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
  const roomsReqRef = useRef(0);
  const roomsAbortRef = useRef<AbortController | null>(null);

  // Customers state
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [customersTotal, setCustomersTotal] = useState(0);
  const [customersPage, setCustomersPage] = useState(1);
  const [customersTotalPages, setCustomersTotalPages] = useState(1);
  const [customersSearch, setCustomersSearch] = useState('');
  const [debouncedCustomersSearch, setDebouncedCustomersSearch] = useState('');
  const [customersLoading, setCustomersLoading] = useState(false);
  const [customersError, setCustomersError] = useState<string | null>(null);
  const customersReqRef = useRef(0);
  const customersAbortRef = useRef<AbortController | null>(null);

  // Audit logs state
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>([]);
  const [auditLoaded, setAuditLoaded] = useState(false);
  const [auditTotal, setAuditTotal] = useState(0);
  const [auditPage, setAuditPage] = useState(1);
  const [auditTotalPages, setAuditTotalPages] = useState(1);
  const [auditEntityFilter, setAuditEntityFilter] = useState('');
  const [auditSearch, setAuditSearch] = useState('');
  const [debouncedAuditSearch, setDebouncedAuditSearch] = useState('');
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const auditReqRef = useRef(0);
  const auditAbortRef = useRef<AbortController | null>(null);

  // Feedback & modals
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const successTimerRef = useRef<number | null>(null);

  const [modifyTarget, setModifyTarget] = useState<Booking | null>(null);
  const [cancelTarget, setCancelTarget] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [transitioningId, setTransitioningId] = useState<number | null>(null);

  const [roomModalOpen, setRoomModalOpen] = useState(false);
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [roomSaving, setRoomSaving] = useState(false);
  const [roomSaveError, setRoomSaveError] = useState<string | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<Room | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isAdmin = user?.role === 'admin';

  const prevSearchRef = useRef(searchTerm);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchTerm);
      if (prevSearchRef.current !== searchTerm) {
        prevSearchRef.current = searchTerm;
        setBookingsPage(1);
      }
    }, 260);
    return () => window.clearTimeout(timer);
  }, [searchTerm]);

  const prevCustomersSearchRef = useRef(customersSearch);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedCustomersSearch(customersSearch);
      if (prevCustomersSearchRef.current !== customersSearch) {
        prevCustomersSearchRef.current = customersSearch;
        setCustomersPage(1);
      }
    }, 260);
    return () => window.clearTimeout(timer);
  }, [customersSearch]);

  const prevAuditSearchRef = useRef(auditSearch);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedAuditSearch(auditSearch);
      if (prevAuditSearchRef.current !== auditSearch) {
        prevAuditSearchRef.current = auditSearch;
        setAuditPage(1);
      }
    }, 260);
    return () => window.clearTimeout(timer);
  }, [auditSearch]);

  useEffect(() => {
    return () => {
      if (successTimerRef.current !== null) {
        window.clearTimeout(successTimerRef.current);
      }
      if (sseTimerRef.current !== null) {
        window.clearTimeout(sseTimerRef.current);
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
    }, 4500);
  };

  const loadStats = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await api.getAdminStats();
      setStats(res.data);
      setStatsError(null);
    } catch (err) {
      setStatsError(
        err instanceof ApiClientError ? err.message : 'Unable to refresh property metrics.',
      );
    }
  }, [isAdmin]);

  const loadBookings = useCallback(async (silent = false) => {
    if (!isAdmin) return;
    bookingsAbortRef.current?.abort();
    const controller = new AbortController();
    bookingsAbortRef.current = controller;
    const reqId = ++bookingsReqRef.current;

    if (!silent) {
      setBookingsLoading(true);
    }
    setBookingsError(null);
    try {
      const res = await api.getAllBookings(
        {
          search: debouncedSearch || undefined,
          status: statusFilter || undefined,
          sortBy,
          sortDir,
          page: bookingsPage,
          limit: 15,
        },
        controller.signal,
      );
      if (reqId === bookingsReqRef.current) {
        const nextTotalPages = res.meta?.totalPages ?? 1;
        if (bookingsPage > nextTotalPages) {
          setBookingsPage(nextTotalPages);
          return;
        }
        setBookings(res.data);
        setBookingsTotal(res.meta?.total ?? res.data.length);
        setBookingsTotalPages(nextTotalPages);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (reqId === bookingsReqRef.current) {
        setBookingsError(
          err instanceof ApiClientError ? err.message : 'Unable to load hotel reservations.',
        );
      }
    } finally {
      if (reqId === bookingsReqRef.current) {
        setBookingsLoading(false);
      }
    }
  }, [isAdmin, debouncedSearch, statusFilter, sortBy, sortDir, bookingsPage]);

  const loadRooms = useCallback(async (silent = false) => {
    if (!isAdmin) return;
    roomsAbortRef.current?.abort();
    const controller = new AbortController();
    roomsAbortRef.current = controller;
    const reqId = ++roomsReqRef.current;

    if (!silent) {
      setRoomsLoading(true);
    }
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
          err instanceof ApiClientError ? err.message : 'Unable to load room inventory.',
        );
      }
    } finally {
      if (reqId === roomsReqRef.current) {
        setRoomsLoading(false);
      }
    }
  }, [isAdmin]);

  const loadCustomers = useCallback(async (silent = false) => {
    if (!isAdmin) return;
    customersAbortRef.current?.abort();
    const controller = new AbortController();
    customersAbortRef.current = controller;
    const reqId = ++customersReqRef.current;

    if (!silent) {
      setCustomersLoading(true);
    }
    setCustomersError(null);
    try {
      const res = await api.getCustomers(
        {
          search: debouncedCustomersSearch || undefined,
          page: customersPage,
          limit: 15,
        },
        controller.signal,
      );
      if (reqId === customersReqRef.current) {
        const nextTotalPages = res.meta?.totalPages ?? 1;
        if (customersPage > nextTotalPages) {
          setCustomersPage(nextTotalPages);
          return;
        }
        setCustomers(res.data);
        setCustomersTotal(res.meta?.total ?? res.data.length);
        setCustomersTotalPages(nextTotalPages);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (reqId === customersReqRef.current) {
        setCustomersError(
          err instanceof ApiClientError ? err.message : 'Unable to load customers.',
        );
      }
    } finally {
      if (reqId === customersReqRef.current) {
        setCustomersLoading(false);
      }
    }
  }, [isAdmin, debouncedCustomersSearch, customersPage]);

  const loadAuditLogs = useCallback(async (silent = false) => {
    if (!isAdmin) return;
    auditAbortRef.current?.abort();
    const controller = new AbortController();
    auditAbortRef.current = controller;
    const reqId = ++auditReqRef.current;

    if (!silent) {
      setAuditLoading(true);
    }
    setAuditError(null);
    try {
      const res = await api.getAuditLogs(
        {
          entityType: auditEntityFilter || undefined,
          search: debouncedAuditSearch || undefined,
          page: auditPage,
          limit: 20,
        },
        controller.signal,
      );
      if (reqId === auditReqRef.current) {
        const nextTotalPages = res.meta?.totalPages ?? 1;
        if (auditPage > nextTotalPages) {
          setAuditPage(nextTotalPages);
          return;
        }
        setAuditLogs(res.data);
        setAuditLoaded(true);
        setAuditTotal(res.meta?.total ?? res.data.length);
        setAuditTotalPages(nextTotalPages);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (reqId === auditReqRef.current) {
        setAuditError(
          err instanceof ApiClientError ? err.message : 'Unable to load audit logs.',
        );
      }
    } finally {
      if (reqId === auditReqRef.current) {
        setAuditLoading(false);
      }
    }
  }, [isAdmin, auditEntityFilter, debouncedAuditSearch, auditPage]);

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
    if (isAdmin && activeTab === 'customers') {
      void loadCustomers();
    }
    return () => {
      customersAbortRef.current?.abort();
    };
  }, [isAdmin, activeTab, loadCustomers]);

  useEffect(() => {
    if (isAdmin && activeTab === 'audit') {
      void loadAuditLogs();
    }
    return () => {
      auditAbortRef.current?.abort();
    };
  }, [isAdmin, activeTab, loadAuditLogs]);

  // Real-time SSE sync for admin operations (accumulates event types so none are clobbered)
  useRealtimeEvents({
    enabled: isAdmin,
    adminStream: true,
    onEvent: (eventType) => {
      sseEventsRef.current.add(eventType);
      if (sseTimerRef.current !== null) {
        window.clearTimeout(sseTimerRef.current);
      }
      sseTimerRef.current = window.setTimeout(() => {
        sseTimerRef.current = null;
        const events = new Set(sseEventsRef.current);
        sseEventsRef.current.clear();

        const reconnected = events.has('reconnected');
        const bookingsOrStats =
          reconnected || events.has('bookings.changed') || events.has('stats.changed');
        const roomsChanged = reconnected || events.has('rooms.changed');
        const auditChanged = reconnected || events.has('audit.changed');

        if (bookingsOrStats || roomsChanged) {
          void loadStats();
        }
        if (bookingsOrStats) {
          void loadBookings(true);
          if (activeTab === 'customers') void loadCustomers(true);
        }
        if (roomsChanged) {
          void loadRooms(true);
        }
        if (auditChanged && activeTab === 'audit') {
          void loadAuditLogs(true);
        }
      }, 120);
    },
  });

  const applyBookingUpdate = (updated: Booking) => {
    const matchesFilter = !statusFilter || updated.status === statusFilter;
    setBookings((prev) =>
      matchesFilter
        ? prev.map((b) => (b.id === updated.id ? updated : b))
        : prev.filter((b) => b.id !== updated.id),
    );
    if (!matchesFilter) {
      void loadBookings(true);
    }
  };

  const handleCancelBooking = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setActionError(null);
    try {
      const res = await api.cancelBooking(cancelTarget.id);
      applyBookingUpdate(res.data);
      flashSuccess(`Booking ${res.data.referenceCode} has been cancelled.`);
      setCancelTarget(null);
      void loadStats();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Unable to cancel booking.');
      setCancelTarget(null);
    } finally {
      setCancelling(false);
    }
  };

  const handleCheckIn = async (booking: Booking) => {
    setTransitioningId(booking.id);
    setActionError(null);
    try {
      const res = await api.checkInBooking(booking.id);
      applyBookingUpdate(res.data);
      flashSuccess(`Guest checked in for ${res.data.referenceCode}.`);
      void loadStats();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Unable to check in guest.');
    } finally {
      setTransitioningId(null);
    }
  };

  const handleCheckOut = async (booking: Booking) => {
    setTransitioningId(booking.id);
    setActionError(null);
    try {
      const res = await api.checkOutBooking(booking.id);
      applyBookingUpdate(res.data);
      flashSuccess(`Guest checked out for ${res.data.referenceCode}. Dates released.`);
      void loadStats();
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Unable to check out guest.');
    } finally {
      setTransitioningId(null);
    }
  };

  const handleSaveRoom = async (payload: UpsertRoomPayload) => {
    setRoomSaving(true);
    setRoomSaveError(null);
    setActionError(null);
    try {
      if (editingRoom) {
        const res = await api.updateRoom(editingRoom.id, payload);
        setRooms((prev) =>
          sortRoomsByRate(prev.map((r) => (r.id === res.data.id ? res.data : r))),
        );
        flashSuccess(`Updated "${res.data.name}".`);
      } else {
        const res = await api.createRoom(payload);
        setRooms((prev) => sortRoomsByRate([...prev, res.data]));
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
    setTogglingRoomId(room.id);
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
        err instanceof ApiClientError ? err.message : 'Unable to update room status.',
      );
    } finally {
      setTogglingRoomId(null);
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
        <div className="mx-auto max-w-lg rounded-[22px] border border-limestone bg-chalk p-8 text-center shadow-card sm:p-10">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-ocean text-champagne">
            <Lock className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
          </div>
          <p className="editorial-eyebrow">Restricted Area</p>
          <h1 className="mt-1.5 font-serif text-4xl text-ocean">Staff Portal Sign In</h1>
          <p className="mt-3 text-sm leading-relaxed text-slateink">
            Accessing the property booking ledger, customer records, and room inventory requires
            authorized administrator credentials.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link to="/staff/login" className="btn-primary">
              Go to Staff Login
            </Link>
            <Link to="/bookings" className="btn-secondary">
              Guest My Stays
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (user.role !== 'admin') {
    return (
      <div className="subpage-shell editorial-container">
        <div className="mx-auto max-w-lg rounded-[22px] border border-limestone bg-chalk p-8 text-center shadow-card sm:p-10">
          <div className="mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-2xl bg-cancelled-bg text-cancelled-ink">
            <ShieldAlert className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
          </div>
          <p className="editorial-eyebrow">Access Restricted</p>
          <h1 className="mt-1.5 font-serif text-4xl text-ocean">Administrator Only</h1>
          <p className="mt-3 text-sm leading-relaxed text-slateink">
            Signed in as <strong>{user.email}</strong> (guest account). Only authorized
            Aurelia Grand staff may view the full bookings ledger or edit room inventory.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link to="/bookings" className="btn-primary">
              Go to My Stays
            </Link>
            <Link to="/staff/login" className="btn-secondary">
              Staff Login
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleExportCsv = async () => {
    setExportingCsv(true);
    setActionError(null);
    try {
      const { blob, filename, truncated } = await api.downloadBookingsCsv({
        search: debouncedSearch || undefined,
        status: statusFilter || undefined,
        sortBy,
        sortDir,
      });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(objectUrl);
      if (truncated) {
        flashSuccess('CSV exported (first 5,000 matching rows). Narrow filters to export more.');
      }
    } catch (err) {
      setActionError(err instanceof ApiClientError ? err.message : 'Unable to export CSV.');
    } finally {
      setExportingCsv(false);
    }
  };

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
              Live PostgreSQL reservations, check-in/out lifecycle, customer records, and audit trail.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href="/api/docs"
              target="_blank"
              rel="noreferrer"
              className="btn-secondary px-4 py-2.5"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              API Docs
            </a>
            <button
              type="button"
              onClick={() => {
                setEditingRoom(null);
                setRoomSaveError(null);
                setActiveTab('rooms');
                setRoomModalOpen(true);
              }}
              className="btn-primary"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Residence
            </button>
          </div>
        </header>

        {actionSuccess && (
          <div
            role="status"
            className="border border-confirmed-ink/25 bg-confirmed-bg px-5 py-3.5 text-sm font-medium text-confirmed-ink"
          >
            {actionSuccess}
          </div>
        )}
        {actionError && <ErrorBanner title="Action could not be completed" message={actionError} />}
        {statsError && (
          <ErrorBanner title="Metrics unavailable" message={statsError} onRetry={() => void loadStats()} />
        )}

        {/* Live PostgreSQL KPI Strip */}
        <section
          aria-label="Property metrics"
          className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6"
        >
          {[
            { label: 'Total Rooms', value: stats ? `${stats.availableRooms}/${stats.totalRooms}` : '-' },
            { label: 'Occupied Now', value: stats ? String(stats.occupiedRooms) : '-' },
            { label: 'Confirmed', value: stats ? String(stats.confirmedBookings) : '-' },
            {
              label: 'Cancelled',
              value: stats ? `${stats.cancelledBookings} (${stats.cancellationRate}%)` : '-',
            },
            { label: 'Customers', value: stats ? String(stats.totalCustomers) : '-' },
            {
              label: 'Active Revenue',
              value: stats ? formatCurrency(stats.totalRevenue) : '-',
              ocean: true,
            },
          ].map((metric) => (
            <div
              key={metric.label}
              className={`rounded-[20px] border p-5 shadow-card ${
                metric.ocean
                  ? 'col-span-2 border-ocean bg-ocean text-white sm:col-span-3 lg:col-span-1'
                  : 'border-limestone bg-chalk text-ocean'
              }`}
            >
              <p
                className={`text-xs font-medium ${
                  metric.ocean ? 'text-champagne' : 'text-slateink'
                }`}
              >
                {metric.label}
              </p>
              <p className="mt-2 font-serif text-3xl leading-none lining-nums tabular-nums">
                {metric.value}
              </p>
            </div>
          ))}
        </section>

        {/* Recent Reservations Live Snapshot */}
        {stats && stats.recentBookings.length > 0 && (
          <section
            aria-label="Recent reservations"
            className="rounded-[20px] border border-limestone bg-chalk p-5 shadow-card"
          >
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-2xl text-ocean">Recent Reservations</h2>
              <span className="text-xs font-medium text-slateink tabular-nums">
                {stats.checkedInBookings} checked in &middot; {stats.checkedOutBookings} completed
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
              {stats.recentBookings.map((recent) => (
                <Link
                  key={recent.id}
                  to={`/confirmation/${encodeURIComponent(recent.referenceCode)}`}
                  state={{ booking: recent }}
                  className="rounded-2xl border border-limestone bg-porcelain p-3.5 transition-all hover:-translate-y-0.5 hover:border-teal hover:bg-white hover:shadow-card"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-ocean tabular-nums">
                      {recent.referenceCode}
                    </span>
                    <StatusBadge status={recent.status} compact />
                  </div>
                  <p className="mt-1.5 truncate text-xs font-medium text-ocean">
                    {recent.customerName}
                  </p>
                  <p className="truncate text-[11px] text-slateink">{recent.roomName}</p>
                </Link>
              ))}
            </div>
          </section>
        )}

        {/* Section Tabs */}
        <div
          role="tablist"
          aria-label="Management sections"
          className="no-scrollbar flex items-center gap-4 overflow-x-auto border-b border-limestone sm:gap-6"
        >
          {(
            [
              { id: 'bookings', label: `Bookings (${stats?.totalBookings ?? bookingsTotal})`, icon: CalendarCheck2 },
              { id: 'rooms', label: `Rooms (${rooms.length})`, icon: BedDouble },
              { id: 'customers', label: `Customers (${stats?.totalCustomers ?? customersTotal})`, icon: Users },
              { id: 'audit', label: auditLoaded ? `Audit Logs (${auditTotal})` : 'Audit Logs', icon: History },
            ] as const
          ).map((tab, idx) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                id={`admin-tab-${tab.id}`}
                type="button"
                role="tab"
                tabIndex={active ? 0 : -1}
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                onKeyDown={(e) => {
                  let nextIdx: number | null = null;
                  if (e.key === 'ArrowRight') nextIdx = (idx + 1) % ADMIN_TABS.length;
                  else if (e.key === 'ArrowLeft')
                    nextIdx = (idx - 1 + ADMIN_TABS.length) % ADMIN_TABS.length;
                  else if (e.key === 'Home') nextIdx = 0;
                  else if (e.key === 'End') nextIdx = ADMIN_TABS.length - 1;
                  if (nextIdx !== null) {
                    e.preventDefault();
                    const nextTab = ADMIN_TABS[nextIdx];
                    if (nextTab) {
                      setActiveTab(nextTab);
                      document.getElementById(`admin-tab-${nextTab}`)?.focus();
                    }
                  }
                }}
                className={`relative inline-flex shrink-0 items-center gap-2 whitespace-nowrap py-3 text-[11px] font-medium uppercase tracking-[0.16em] transition-colors ${
                  active ? 'text-ocean' : 'text-slateink hover:text-ocean'
                }`}
              >
                <Icon className="h-4 w-4 text-terracotta" strokeWidth={1.5} aria-hidden="true" />
                {tab.label}
                {active && (
                  <motion.span
                    layoutId="admin-tab"
                    transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                    className="absolute inset-x-0 -bottom-px h-[2px] bg-ocean"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* BOOKINGS TAB */}
        {activeTab === 'bookings' && (
          <section role="tabpanel" aria-label="Bookings ledger" className="space-y-5">
            <div className="flex flex-col gap-4 rounded-[20px] border border-limestone bg-chalk p-5 shadow-card lg:flex-row lg:items-end lg:justify-between">
              <div className="flex flex-1 flex-col gap-4 sm:flex-row sm:items-end">
                <div className="min-w-0 flex-1 sm:max-w-sm">
                  <label htmlFor="admin-booking-search" className="editorial-label">
                    Search Reservations
                  </label>
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-bronze"
                      aria-hidden="true"
                    />
                    <input
                      id="admin-booking-search"
                      type="search"
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      placeholder="Reference, guest, email, or room"
                      className="editorial-input-underline pl-10"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="admin-booking-status" className="editorial-label">
                    Status
                  </label>
                  <select
                    id="admin-booking-status"
                    value={statusFilter}
                    onChange={(e) => {
                      setStatusFilter(parseStatusFilter(e.target.value));
                      setBookingsPage(1);
                    }}
                    className="editorial-input-underline min-w-[140px]"
                  >
                    <option value="">All Statuses</option>
                    <option value="confirmed">Confirmed</option>
                    <option value="checked_in">Checked In</option>
                    <option value="checked_out">Checked Out</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="admin-booking-sort" className="editorial-label">
                    Sort By
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      id="admin-booking-sort"
                      value={sortBy}
                      onChange={(e) => {
                        setSortBy(e.target.value as SortField);
                        setBookingsPage(1);
                      }}
                      className="editorial-input-underline min-w-[130px]"
                    >
                      <option value="createdAt">Created</option>
                      <option value="checkInDate">Check-In</option>
                      <option value="totalAmount">Total</option>
                      <option value="status">Status</option>
                    </select>
                    <button
                      type="button"
                      aria-label={`Sort direction ${sortDir === 'asc' ? 'ascending' : 'descending'}`}
                      onClick={() => {
                        setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
                        setBookingsPage(1);
                      }}
                      className="btn-sm border border-bronze/70 bg-porcelain text-ocean hover:border-ocean"
                    >
                      {sortDir.toUpperCase()}
                    </button>
                  </div>
                </div>
              </div>

              <button
                type="button"
                disabled={exportingCsv}
                onClick={() => void handleExportCsv()}
                className="btn-secondary shrink-0 px-4 py-2.5 disabled:opacity-60"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                {exportingCsv ? 'Exporting...' : 'Export CSV'}
              </button>
            </div>

            {bookingsLoading ? (
              <TableSkeleton rows={5} />
            ) : bookingsError ? (
              <ErrorBanner
                title="Unable to load bookings"
                message={bookingsError}
                onRetry={loadBookings}
              />
            ) : bookings.length === 0 ? (
              <EmptyState
                title="No bookings match"
                description="Try clearing your search or status filter."
              />
            ) : (
              <>
                <div className="overflow-x-auto rounded-[20px] border border-limestone bg-chalk shadow-card">
                  <table className="min-w-full divide-y divide-limestone text-left text-sm">
                    <thead className="bg-mist/80 text-xs font-semibold text-ocean">
                      <tr>
                        <th scope="col" className="px-4 py-3">Reference</th>
                        <th scope="col" className="px-4 py-3">Guest</th>
                        <th scope="col" className="px-4 py-3">Residence</th>
                        <th scope="col" className="px-4 py-3">Dates</th>
                        <th scope="col" className="px-4 py-3">Total</th>
                        <th scope="col" className="px-4 py-3">Status</th>
                        <th scope="col" className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-limestone">
                      {bookings.map((b) => {
                        const busy = transitioningId === b.id;
                        const todayUtc = todayISO();
                        const canCheckIn = todayUtc >= b.checkInDate && todayUtc < b.checkOutDate;
                        return (
                          <tr key={b.id} className="hover:bg-porcelain/70">
                            <td className="px-4 py-3 font-mono text-xs text-ocean tabular-nums">
                              <div>{b.referenceCode}</div>
                              <div className="text-[10px] text-slateink">ID #{b.id}</div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-medium text-ocean">{b.customerName}</div>
                              <div className="text-xs text-slateink">{b.customerEmail}</div>
                            </td>
                            <td className="px-4 py-3">
                              <div className="text-ocean">{b.roomName}</div>
                              <div className="text-xs text-slateink">{b.roomType}</div>
                            </td>
                            <td className="px-4 py-3 text-xs text-slateink tabular-nums">
                              <div>{formatDateRange(b.checkInDate, b.checkOutDate)}</div>
                              <div>
                                {pluralize(b.nights, 'night')} &middot; {pluralize(b.guests, 'guest')}
                              </div>
                            </td>
                            <td className="px-4 py-3 font-serif text-lg text-ocean tabular-nums">
                              {formatCurrencyExact(b.totalAmount)}
                            </td>
                            <td className="px-4 py-3">
                              <StatusBadge status={b.status} />
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex flex-wrap items-center justify-end gap-1.5">
                                <Link
                                  to={`/confirmation/${encodeURIComponent(b.referenceCode)}`}
                                  state={{ booking: b }}
                                  aria-label={`View folio ${b.referenceCode}`}
                                  className="btn-sm border border-bronze/60 bg-porcelain text-ocean hover:border-ocean"
                                >
                                  Folio
                                </Link>
                                {b.status === 'confirmed' && (
                                  <>
                                    <button
                                      type="button"
                                      disabled={busy || !canCheckIn}
                                      title={
                                        !canCheckIn
                                          ? 'Check-in is only allowed during the reserved stay (UTC).'
                                          : undefined
                                      }
                                      onClick={() => void handleCheckIn(b)}
                                      aria-label={`Check in ${b.referenceCode}`}
                                      className="btn-sm border border-ocean/40 bg-[#E6EEF4] text-ocean hover:bg-ocean hover:text-porcelain"
                                    >
                                      <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                                      Check In
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => setModifyTarget(b)}
                                      aria-label={`Modify ${b.referenceCode}`}
                                      className="btn-sm border border-bronze/60 bg-porcelain text-ocean hover:border-ocean"
                                    >
                                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => setCancelTarget(b)}
                                      aria-label={`Cancel ${b.referenceCode}`}
                                      className="btn-sm border border-cancelled-ink/35 bg-chalk text-cancelled-ink hover:bg-cancelled-bg"
                                    >
                                      <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                                    </button>
                                  </>
                                )}
                                {b.status === 'checked_in' && (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => void handleCheckOut(b)}
                                    aria-label={`Check out ${b.referenceCode}`}
                                    className="btn-sm border border-confirmed-ink/40 bg-confirmed-bg text-confirmed-ink hover:bg-confirmed-ink hover:text-white"
                                  >
                                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                                    Check Out
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination */}
                <div className="flex items-center justify-between text-xs text-slateink tabular-nums">
                  <span>
                    Page {bookingsPage} of {bookingsTotalPages} ({bookingsTotal} total reservations)
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={bookingsPage <= 1}
                      onClick={() => setBookingsPage((p) => Math.max(1, p - 1))}
                      className="btn-sm border border-bronze/60 bg-chalk text-ocean hover:border-ocean disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={bookingsPage >= bookingsTotalPages}
                      onClick={() => setBookingsPage((p) => p + 1)}
                      className="btn-sm border border-bronze/60 bg-chalk text-ocean hover:border-ocean disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {/* ROOMS TAB */}
        {activeTab === 'rooms' && (
          <section role="tabpanel" aria-label="Rooms inventory" className="space-y-5">
            {roomsLoading ? (
              <TableSkeleton rows={4} />
            ) : roomsError ? (
              <ErrorBanner title="Unable to load rooms" message={roomsError} onRetry={loadRooms} />
            ) : rooms.length === 0 ? (
              <EmptyState title="No rooms configured" description="Add your first residence." />
            ) : (
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                {rooms.map((room) => (
                  <article
                    key={room.id}
                    className="flex flex-col gap-4 rounded-[20px] border border-limestone bg-chalk p-5 shadow-card transition-all hover:shadow-card-hover sm:flex-row"
                  >
                    <div className="w-full shrink-0 overflow-hidden rounded-2xl sm:w-40">
                      <RoomImage
                        src={room.imageUrl}
                        alt={room.name}
                        aspectClassName="aspect-[16/10]"
                      />
                    </div>
                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="editorial-eyebrow">{room.roomType}</span>
                          <AvailabilityBadge isAvailable={room.isAvailable} />
                        </div>
                        <h3 className="mt-1 font-serif text-2xl text-ocean">{room.name}</h3>
                        <p className="mt-1 text-xs text-slateink tabular-nums">
                          {formatCurrencyExact(room.pricePerNight)} / night &middot; Up to{' '}
                          {pluralize(room.maxGuests, 'guest')}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={togglingRoomId === room.id}
                          onClick={() => void handleToggleAvailability(room)}
                          aria-label={`${room.isAvailable ? 'Pause' : 'Enable'} ${room.name}`}
                          className="btn-sm border border-bronze/60 bg-porcelain text-ocean hover:border-ocean disabled:opacity-50"
                        >
                          <Power className="h-3.5 w-3.5" aria-hidden="true" />
                          {togglingRoomId === room.id
                            ? 'Saving...'
                            : room.isAvailable
                              ? 'Pause'
                              : 'Enable'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingRoom(room);
                            setRoomSaveError(null);
                            setRoomModalOpen(true);
                          }}
                          aria-label={`Edit ${room.name}`}
                          className="btn-sm border border-bronze/60 bg-porcelain text-ocean hover:border-ocean"
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(room)}
                          aria-label={`Delete ${room.name}`}
                          className="btn-sm border border-cancelled-ink/35 bg-chalk text-cancelled-ink hover:bg-cancelled-bg"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {/* CUSTOMERS TAB */}
        {activeTab === 'customers' && (
          <section role="tabpanel" aria-label="Customer directory" className="space-y-5">
            <div className="rounded-[20px] border border-limestone bg-chalk p-5 shadow-card">
              <label htmlFor="admin-customer-search" className="editorial-label">
                Search Customers
              </label>
              <input
                id="admin-customer-search"
                type="search"
                value={customersSearch}
                onChange={(e) => setCustomersSearch(e.target.value)}
                placeholder="Name, email, or phone"
                className="editorial-input-underline max-w-sm"
              />
            </div>

            {customersLoading ? (
              <TableSkeleton rows={4} />
            ) : customersError ? (
              <ErrorBanner
                title="Unable to load customers"
                message={customersError}
                onRetry={loadCustomers}
              />
            ) : customers.length === 0 ? (
              <EmptyState title="No customers found" description="Registered guests will appear here." />
            ) : (
              <>
                <div className="overflow-x-auto rounded-[20px] border border-limestone bg-chalk shadow-card">
                  <table className="min-w-full divide-y divide-limestone text-left text-sm">
                    <thead className="bg-mist/80 text-xs font-semibold text-ocean">
                      <tr>
                        <th scope="col" className="px-4 py-3">Customer</th>
                        <th scope="col" className="px-4 py-3">Phone</th>
                        <th scope="col" className="px-4 py-3">Bookings</th>
                        <th scope="col" className="px-4 py-3">Total Spend</th>
                        <th scope="col" className="px-4 py-3">Joined</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-limestone">
                      {customers.map((c) => (
                        <tr key={c.id}>
                          <td className="px-4 py-3">
                            <div className="font-medium text-ocean">{c.fullName}</div>
                            <div className="text-xs text-slateink">{c.email}</div>
                          </td>
                          <td className="px-4 py-3 text-xs text-slateink tabular-nums">
                            {c.phone ?? 'Not provided'}
                          </td>
                          <td className="px-4 py-3 text-xs text-ocean tabular-nums">
                            {c.bookingCount} total ({c.confirmedCount} confirmed, {c.cancelledCount} cancelled)
                          </td>
                          <td className="px-4 py-3 font-serif text-lg text-ocean tabular-nums">
                            {formatCurrencyExact(c.totalSpent)}
                          </td>
                          <td className="px-4 py-3 text-xs text-slateink tabular-nums">
                            {formatTimestamp(c.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between text-xs text-slateink tabular-nums">
                  <span>
                    Page {customersPage} of {customersTotalPages} ({customersTotal} customers)
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={customersPage <= 1}
                      onClick={() => setCustomersPage((p) => Math.max(1, p - 1))}
                      className="btn-sm border border-bronze/60 bg-chalk text-ocean disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={customersPage >= customersTotalPages}
                      onClick={() => setCustomersPage((p) => p + 1)}
                      className="btn-sm border border-bronze/60 bg-chalk text-ocean disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {/* AUDIT LOGS TAB */}
        {activeTab === 'audit' && (
          <section role="tabpanel" aria-label="Audit logs" className="space-y-5">
            <div className="flex flex-col gap-4 rounded-[20px] border border-limestone bg-chalk p-5 shadow-card sm:flex-row sm:items-end">
              <div className="flex-1 sm:max-w-sm">
                <label htmlFor="admin-audit-search" className="editorial-label">
                  Search Audit Trail
                </label>
                <input
                  id="admin-audit-search"
                  type="search"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Action, entity ID, actor email, or request ID"
                  className="editorial-input-underline"
                />
              </div>
              <div>
                <label htmlFor="admin-audit-entity" className="editorial-label">
                  Entity
                </label>
                <select
                  id="admin-audit-entity"
                  value={auditEntityFilter}
                  onChange={(e) => {
                    setAuditEntityFilter(e.target.value);
                    setAuditPage(1);
                  }}
                  className="editorial-input-underline min-w-[140px]"
                >
                  <option value="">All Entities</option>
                  <option value="booking">Booking</option>
                  <option value="room">Room</option>
                  <option value="user">User</option>
                  <option value="auth">Auth</option>
                </select>
              </div>
            </div>

            {auditLoading ? (
              <TableSkeleton rows={5} />
            ) : auditError ? (
              <ErrorBanner title="Unable to load audit logs" message={auditError} onRetry={loadAuditLogs} />
            ) : auditLogs.length === 0 ? (
              <EmptyState title="No audit entries yet" description="Mutations will appear here automatically." />
            ) : (
              <>
                <div className="overflow-x-auto rounded-[20px] border border-limestone bg-chalk shadow-card">
                  <table className="min-w-full divide-y divide-limestone text-left text-xs">
                    <thead className="bg-mist/80 text-xs font-semibold text-ocean">
                      <tr>
                        <th scope="col" className="px-4 py-3">Timestamp</th>
                        <th scope="col" className="px-4 py-3">Action</th>
                        <th scope="col" className="px-4 py-3">Entity</th>
                        <th scope="col" className="px-4 py-3">Actor</th>
                        <th scope="col" className="px-4 py-3">Request ID</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-limestone">
                      {auditLogs.map((log) => (
                        <tr key={log.id}>
                          <td className="px-4 py-3 whitespace-nowrap text-slateink tabular-nums">
                            {formatTimestamp(log.createdAt)}
                          </td>
                          <td className="px-4 py-3 font-mono text-ocean">{log.action}</td>
                          <td className="px-4 py-3 text-ocean">
                            {log.entityType}
                            {log.entityId ? ` #${log.entityId}` : ''}
                          </td>
                          <td className="px-4 py-3 text-slateink">
                            {log.actorEmail ?? log.actorRole ?? 'system'}
                          </td>
                          <td className="px-4 py-3 font-mono text-[11px] text-slateink">
                            {log.requestId ? log.requestId.slice(0, 12) : 'n/a'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="flex items-center justify-between text-xs text-slateink tabular-nums">
                  <span>
                    Page {auditPage} of {auditTotalPages} ({auditTotal} audit events)
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={auditPage <= 1}
                      onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                      className="btn-sm border border-bronze/60 bg-chalk text-ocean disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={auditPage >= auditTotalPages}
                      onClick={() => setAuditPage((p) => p + 1)}
                      className="btn-sm border border-bronze/60 bg-chalk text-ocean disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        <ModifyBookingModal
          booking={modifyTarget}
          onUpdated={(updated) => {
            applyBookingUpdate(updated);
            flashSuccess(`Booking ${updated.referenceCode} updated.`);
            void loadStats();
          }}
          onClose={() => setModifyTarget(null)}
        />

        <RoomFormModal
          open={roomModalOpen}
          editingRoom={editingRoom}
          submitting={roomSaving}
          error={roomSaveError}
          onSubmit={handleSaveRoom}
          onClose={() => {
            if (!roomSaving) {
              setRoomModalOpen(false);
              setEditingRoom(null);
            }
          }}
        />

        <ConfirmModal
          open={Boolean(cancelTarget)}
          title="Cancel this reservation?"
          description={
            cancelTarget
              ? `Booking ${cancelTarget.referenceCode} for ${cancelTarget.customerName} (${formatDateRange(cancelTarget.checkInDate, cancelTarget.checkOutDate)}) will be cancelled and its dates freed immediately.`
              : ''
          }
          confirmLabel="Yes, cancel booking"
          cancelLabel="Keep reservation"
          loading={cancelling}
          onConfirm={() => void handleCancelBooking()}
          onClose={() => setCancelTarget(null)}
        />

        <ConfirmModal
          open={Boolean(deleteTarget)}
          title="Delete this residence?"
          description={
            deleteTarget
              ? `Attempting to remove "${deleteTarget.name}". Rooms with historical bookings are protected by database foreign keys.`
              : ''
          }
          confirmLabel="Delete Room"
          cancelLabel="Cancel"
          loading={deleting}
          onConfirm={() => void handleDeleteRoom()}
          onClose={() => setDeleteTarget(null)}
        />
      </div>
    </div>
  );
}
