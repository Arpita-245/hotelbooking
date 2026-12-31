import { Router } from 'express';
import { requireAdmin } from '../../middleware/auth';
import { asyncHandler } from '../../middleware/validate';
import { getAdminStats } from './admin.service';

export const adminRouter = Router();

adminRouter.get(
  '/stats',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const stats = await getAdminStats();
    res.status(200).json({ data: stats });
  }),
);
