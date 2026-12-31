import { mapBookingRow, type BookingRow } from '../../db/mappers';
import { pool } from '../../db/pool';
import { escapeLikePattern } from '../../utils/sql';
import type { ListAuditLogsQuery, ListCustomersQuery } from './admin.schema';

export interface AdminStatsRow {
  total_rooms: number;
  available_rooms: number;
  inactive_rooms: number;
  occupied_rooms: number;
  total_bookings: number;
  confirmed_bookings: number;
  checked_in_bookings: number;
  checked_out_bookings: number;
  cancelled_bookings: number;
  total_revenue: string | number;
  confirmed_value: string | number;
  cancelled_value: string | number;
  total_customers: number;
}

export interface CustomerRow {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  booking_count: number;
  confirmed_count: number;
  cancelled_count: number;
  total_spent: string | number;
  created_at: Date | string;
}

export interface AuditLogRow {
  id: string | number;
  request_id: string | null;
  actor_user_id: number | null;
  actor_email: string | null;
  actor_name: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata: Record<string, unknown>;
  created_at: Date | string;
}

const RECENT_BOOKINGS_SQL = `
  SELECT
    b.id,
    b.reference_code,
    b.room_id,
    b.user_id,
    r.name AS room_name,
    r.room_type AS room_type,
    r.image_url AS room_image_url,
    b.customer_name,
    b.customer_email,
    b.check_in_date,
    b.check_out_date,
    b.guests,
    b.nights,
    b.price_per_night_snapshot,
    b.total_amount,
    b.status,
    b.special_requests,
    b.checked_in_at,
    b.checked_out_at,
    b.cancelled_at,
    b.modified_at,
    b.created_at,
    b.updated_at
  FROM bookings b
  INNER JOIN rooms r ON r.id = b.room_id
  ORDER BY b.created_at DESC, b.id DESC
  LIMIT 5
`;

export async function fetchAdminStats(): Promise<{
  stats: AdminStatsRow;
  recentBookings: ReturnType<typeof mapBookingRow>[];
}> {
  const [statsRes, recentRes] = await Promise.all([
    pool.query<AdminStatsRow>(`
      SELECT
        (SELECT COUNT(*)::int FROM rooms) AS total_rooms,
        (SELECT COUNT(*)::int FROM rooms WHERE is_available = TRUE) AS available_rooms,
        (SELECT COUNT(*)::int FROM rooms WHERE is_available = FALSE) AS inactive_rooms,
        (SELECT COUNT(DISTINCT room_id)::int FROM bookings WHERE status = 'checked_in') AS occupied_rooms,
        (SELECT COUNT(*)::int FROM users WHERE role = 'guest') AS total_customers,
        COUNT(*)::int AS total_bookings,
        COUNT(*) FILTER (WHERE status = 'confirmed')::int AS confirmed_bookings,
        COUNT(*) FILTER (WHERE status = 'checked_in')::int AS checked_in_bookings,
        COUNT(*) FILTER (WHERE status = 'checked_out')::int AS checked_out_bookings,
        COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled_bookings,
        COALESCE(SUM(total_amount) FILTER (WHERE status IN ('confirmed', 'checked_in', 'checked_out')), 0)::numeric(12, 2) AS total_revenue,
        COALESCE(SUM(total_amount) FILTER (WHERE status = 'confirmed'), 0)::numeric(12, 2) AS confirmed_value,
        COALESCE(SUM(total_amount) FILTER (WHERE status = 'cancelled'), 0)::numeric(12, 2) AS cancelled_value
      FROM bookings
    `),
    pool.query<BookingRow>(RECENT_BOOKINGS_SQL),
  ]);

  const row = statsRes.rows[0] ?? {
    total_rooms: 0,
    available_rooms: 0,
    inactive_rooms: 0,
    occupied_rooms: 0,
    total_bookings: 0,
    confirmed_bookings: 0,
    checked_in_bookings: 0,
    checked_out_bookings: 0,
    cancelled_bookings: 0,
    total_revenue: 0,
    confirmed_value: 0,
    cancelled_value: 0,
    total_customers: 0,
  };

  return {
    stats: row,
    recentBookings: recentRes.rows.map(mapBookingRow),
  };
}

export async function findCustomers(query: ListCustomersQuery): Promise<{
  rows: CustomerRow[];
  total: number;
}> {
  const conditions: string[] = [`u.role = 'guest'`];
  const params: unknown[] = [];

  if (query.search) {
    params.push(`%${escapeLikePattern(query.search)}%`);
    const idx = params.length;
    conditions.push(`(u.full_name ILIKE $${idx} ESCAPE '\\' OR u.email ILIKE $${idx} ESCAPE '\\' OR COALESCE(u.phone, '') ILIKE $${idx} ESCAPE '\\')`);
  }

  const whereClause = `WHERE ${conditions.join(' AND ')}`;
  const countRes = await pool.query<{ total: number }>(
    `SELECT COUNT(*)::int AS total FROM users u ${whereClause}`,
    params,
  );
  const total = countRes.rows[0]?.total ?? 0;

  const offset = (query.page - 1) * query.limit;
  const rowsParams = [...params, query.limit, offset];
  const rowsRes = await pool.query<CustomerRow>(
    `SELECT
       u.id,
       u.full_name,
       u.email,
       u.phone,
       u.created_at,
       COUNT(b.id)::int AS booking_count,
       COUNT(b.id) FILTER (WHERE b.status IN ('confirmed', 'checked_in', 'checked_out'))::int AS confirmed_count,
       COUNT(b.id) FILTER (WHERE b.status = 'cancelled')::int AS cancelled_count,
       COALESCE(SUM(b.total_amount) FILTER (WHERE b.status IN ('confirmed', 'checked_in', 'checked_out')), 0)::numeric(12, 2) AS total_spent
     FROM users u
     LEFT JOIN bookings b ON b.user_id = u.id
     ${whereClause}
     GROUP BY u.id
     ORDER BY u.created_at DESC, u.id DESC
     LIMIT $${rowsParams.length - 1} OFFSET $${rowsParams.length}`,
    rowsParams,
  );

  return { rows: rowsRes.rows, total };
}

export async function findAuditLogs(query: ListAuditLogsQuery): Promise<{
  rows: AuditLogRow[];
  total: number;
}> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (query.action) {
    params.push(`%${escapeLikePattern(query.action)}%`);
    conditions.push(`al.action ILIKE $${params.length} ESCAPE '\\'`);
  }

  if (query.entityType) {
    params.push(query.entityType);
    conditions.push(`al.entity_type = $${params.length}`);
  }

  if (query.search) {
    params.push(`%${escapeLikePattern(query.search)}%`);
    const idx = params.length;
    conditions.push(
      `(al.action ILIKE $${idx} ESCAPE '\\' OR COALESCE(al.entity_id, '') ILIKE $${idx} ESCAPE '\\' OR COALESCE(al.request_id, '') ILIKE $${idx} ESCAPE '\\' OR COALESCE(u.email, '') ILIKE $${idx} ESCAPE '\\')`,
    );
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const countRes = await pool.query<{ total: number }>(
    `SELECT COUNT(*)::int AS total
     FROM audit_logs al
     LEFT JOIN users u ON u.id = al.actor_user_id
     ${whereClause}`,
    params,
  );
  const total = countRes.rows[0]?.total ?? 0;

  const offset = (query.page - 1) * query.limit;
  const rowsParams = [...params, query.limit, offset];
  const rowsRes = await pool.query<AuditLogRow>(
    `SELECT
       al.id,
       al.request_id,
       al.actor_user_id,
       u.email AS actor_email,
       u.full_name AS actor_name,
       al.actor_role,
       al.action,
       al.entity_type,
       al.entity_id,
       al.metadata,
       al.created_at
     FROM audit_logs al
     LEFT JOIN users u ON u.id = al.actor_user_id
     ${whereClause}
     ORDER BY al.created_at DESC, al.id DESC
     LIMIT $${rowsParams.length - 1} OFFSET $${rowsParams.length}`,
    rowsParams,
  );

  return { rows: rowsRes.rows, total };
}
