import { Router } from 'express';
import { requireAuth } from '../../middleware/auth';
import { authRateLimiter, refreshRateLimiter } from '../../middleware/rateLimit';
import { asyncHandler, validateBody } from '../../middleware/validate';
import * as authController from './auth.controller';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from './auth.schema';

export const authRouter = Router();

authRouter.post('/register', authRateLimiter, validateBody(registerSchema), asyncHandler(authController.register));
authRouter.post('/login', authRateLimiter, validateBody(loginSchema), asyncHandler(authController.login));
authRouter.post('/refresh', refreshRateLimiter, asyncHandler(authController.refresh));
authRouter.post('/logout', asyncHandler(authController.logout));
authRouter.post('/logout-all', requireAuth, asyncHandler(authController.logoutAll));
authRouter.get('/me', requireAuth, asyncHandler(authController.me));
authRouter.patch(
  '/profile',
  requireAuth,
  validateBody(updateProfileSchema),
  asyncHandler(authController.updateProfile),
);
authRouter.post(
  '/change-password',
  requireAuth,
  authRateLimiter,
  validateBody(changePasswordSchema),
  asyncHandler(authController.changePassword),
);
