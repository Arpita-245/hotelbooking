import { Router } from 'express';
import { requireAdmin } from '../../middleware/auth';
import { asyncHandler } from '../../middleware/validate';
import * as adminController from './admin.controller';

export const adminRouter = Router();

adminRouter.use(requireAdmin);

adminRouter.get('/stats', asyncHandler(adminController.getStats));
adminRouter.get('/customers', asyncHandler(adminController.getCustomers));
adminRouter.get('/audit-logs', asyncHandler(adminController.getAuditLogs));
adminRouter.get('/bookings/export', asyncHandler(adminController.exportBookingsCsv));
