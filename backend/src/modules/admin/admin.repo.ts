import { pool } from '../../db/pool';

export interface AdminStatsRow {
  total_rooms: number;
  available_rooms: number;
  total_bookings: number;
  confirmed_bookings: number;
  cancelled_bookings: number;
  total_revenue: string | number;
}

export async function fetchAdminStats(): Promise<AdminStatsRow> {
  const result = await pool.query<AdminStatsRow>(
    `SELECT
       (SELECT COUNT(*)::int FROM rooms) AS total_rooms,
       (SELECT COUNT(*)::int FROM rooms WHERE is_available = TRUE) AS available_rooms,
       COUNT(*)::int AS total_bookings,
       COUNT(*) FILTER (WHERE status = 'confirmed')::int AS confirmed_bookings,
       COUNT(*) FILTER (WHERE status = 'cancelled')::int AS cancelled_bookings,
       COALESCE(SUM(total_amount) FILTER (WHERE status = 'confirmed'), 0)::numeric(12, 2) AS total_revenue
     FROM bookings`,
  );
  const row = result.rows[0];
  if (!row) {
    return {
      total_rooms: 0,
      available_rooms: 0,
      total_bookings: 0,
      confirmed_bookings: 0,
      cancelled_bookings: 0,
      total_revenue: 0,
    };
  }
  return row;
}
