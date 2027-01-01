import { parseOrThrow, type AsyncRequestHandler } from '../../middleware/validate';
import { recordAuditLog } from '../audit/audit.service';
import { listBookingsQuerySchema } from '../bookings/bookings.schema';
import { emitAdminAuditChanged } from '../events/events.hub';
import * as bookingsService from '../bookings/bookings.service';
import { listAuditLogsQuerySchema, listCustomersQuerySchema } from './admin.schema';
import * as adminService from './admin.service';

export const getStats: AsyncRequestHandler = async (_req, res) => {
  const stats = await adminService.getAdminStats();
  res.status(200).json({ data: stats });
};

export const getCustomers: AsyncRequestHandler = async (req, res) => {
  const query = parseOrThrow(listCustomersQuerySchema, req.query);
  const { customers, total } = await adminService.listCustomers(query);
  res.status(200).json({
    data: customers,
    meta: {
      count: customers.length,
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  });
};

export const getAuditLogs: AsyncRequestHandler = async (req, res) => {
  const query = parseOrThrow(listAuditLogsQuerySchema, req.query);
  const { logs, total } = await adminService.listAuditLogs(query);
  res.status(200).json({
    data: logs,
    meta: {
      count: logs.length,
      total,
      page: query.page,
      limit: query.limit,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  });
};

export const exportBookingsCsv: AsyncRequestHandler = async (req, res) => {
  const MAX_EXPORT_ROWS = 5000;
  const parsed = parseOrThrow(listBookingsQuerySchema, req.query);
  const query = {
    ...parsed,
    page: 1,
    limit: MAX_EXPORT_ROWS,
  };
  const { bookings, total } = await bookingsService.listAllBookings(query, {
    maxLimit: MAX_EXPORT_ROWS,
  });

  const header = [
    'ID',
    'Reference Code',
    'Status',
    'Customer Name',
    'Customer Email',
    'Room Name',
    'Room Type',
    'Check-In',
    'Check-Out',
    'Nights',
    'Guests',
    'Rate Snapshot',
    'Total Amount',
    'Created At',
  ].join(',');

  const lines = bookings.map((b) =>
    [
      b.id,
      b.referenceCode,
      b.status,
      b.customerName,
      b.customerEmail,
      b.roomName,
      b.roomType,
      b.checkInDate,
      b.checkOutDate,
      b.nights,
      b.guests,
      b.pricePerNightSnapshot.toFixed(2),
      b.totalAmount.toFixed(2),
      b.createdAt,
    ]
      .map(adminService.escapeCsvCell)
      .join(','),
  );

  const csv = [header, ...lines].join('\r\n');
  await recordAuditLog({
    requestId: req.requestId,
    actorUserId: req.user?.id ?? null,
    actorRole: req.user?.role ?? 'admin',
    action: 'booking.exported_csv',
    entityType: 'booking',
    metadata: {
      rowCount: bookings.length,
      totalMatching: total,
      truncated: total > bookings.length,
      statusFilter: query.status ?? null,
    },
  });
  emitAdminAuditChanged();
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="aurelia-bookings.csv"');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Export-Row-Count', String(bookings.length));
  res.setHeader('X-Export-Truncated', total > bookings.length ? 'true' : 'false');
  res.status(200).send(csv);
};
