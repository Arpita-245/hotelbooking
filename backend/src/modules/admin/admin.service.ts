import type { AdminStats } from '../../types/api';
import { fetchAdminStats } from './admin.repo';

export async function getAdminStats(): Promise<AdminStats> {
  const row = await fetchAdminStats();
  return {
    totalRooms: Number(row.total_rooms),
    availableRooms: Number(row.available_rooms),
    totalBookings: Number(row.total_bookings),
    confirmedBookings: Number(row.confirmed_bookings),
    cancelledBookings: Number(row.cancelled_bookings),
    totalRevenue: Number(row.total_revenue),
  };
}
