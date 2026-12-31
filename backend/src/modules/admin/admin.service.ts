import type { AdminCustomer, AdminStats, AuditLogEntry } from '../../types/api';
import * as adminRepo from './admin.repo';
import type { ListAuditLogsQuery, ListCustomersQuery } from './admin.schema';

export async function getAdminStats(): Promise<AdminStats> {
  const { stats: row, recentBookings } = await adminRepo.fetchAdminStats();
  const totalBookings = Number(row.total_bookings);
  const cancelledBookings = Number(row.cancelled_bookings);
  const cancellationRate =
    totalBookings > 0 ? Math.round((cancelledBookings / totalBookings) * 1000) / 10 : 0;

  return {
    totalRooms: Number(row.total_rooms),
    availableRooms: Number(row.available_rooms),
    inactiveRooms: Number(row.inactive_rooms),
    occupiedRooms: Number(row.occupied_rooms),
    totalBookings,
    confirmedBookings: Number(row.confirmed_bookings),
    checkedInBookings: Number(row.checked_in_bookings),
    checkedOutBookings: Number(row.checked_out_bookings),
    cancelledBookings,
    totalRevenue: Number(row.total_revenue),
    confirmedValue: Number(row.confirmed_value),
    cancelledValue: Number(row.cancelled_value),
    cancellationRate,
    totalCustomers: Number(row.total_customers),
    recentBookings,
  };
}

export async function listCustomers(query: ListCustomersQuery): Promise<{
  customers: AdminCustomer[];
  total: number;
}> {
  const { rows, total } = await adminRepo.findCustomers(query);
  return {
    total,
    customers: rows.map((row) => ({
      id: Number(row.id),
      fullName: row.full_name,
      email: row.email,
      phone: row.phone ?? null,
      bookingCount: Number(row.booking_count),
      confirmedCount: Number(row.confirmed_count),
      cancelledCount: Number(row.cancelled_count),
      totalSpent: Number(row.total_spent),
      createdAt:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : new Date(row.created_at).toISOString(),
    })),
  };
}

export async function listAuditLogs(query: ListAuditLogsQuery): Promise<{
  logs: AuditLogEntry[];
  total: number;
}> {
  const { rows, total } = await adminRepo.findAuditLogs(query);
  return {
    total,
    logs: rows.map((row) => ({
      id: Number(row.id),
      requestId: row.request_id,
      actorUserId: row.actor_user_id !== null ? Number(row.actor_user_id) : null,
      actorEmail: row.actor_email,
      actorName: row.actor_name,
      actorRole: row.actor_role,
      action: row.action,
      entityType: row.entity_type,
      entityId: row.entity_id,
      metadata: row.metadata ?? {},
      createdAt:
        row.created_at instanceof Date
          ? row.created_at.toISOString()
          : new Date(row.created_at).toISOString(),
    })),
  };
}

/**
 * Neutralizes spreadsheet formula injection (CWE-1236) and formats RFC 4180 CSV cells.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^\s*[=+\-@]|^[\t\r\n]/.test(raw) ? `'${raw}` : raw;
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}
