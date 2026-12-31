import { Router } from 'express';
import {
  getClearSessionCookieOptions,
  getClearSessionHintCookieOptions,
  getSessionCookieOptions,
  getSessionHintCookieOptions,
  requireAuth,
  SESSION_COOKIE_NAME,
  SESSION_HINT_COOKIE_NAME,
} from '../../middleware/auth';
import { authRateLimiter } from '../../middleware/rateLimit';
import { asyncHandler, validateBody } from '../../middleware/validate';
import { HttpError } from '../../utils/httpError';
import { loginSchema, registerSchema } from './auth.schema';
import * as authService from './auth.service';

export const authRouter = Router();

authRouter.post(
  '/register',
  authRateLimiter,
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const { user, token } = await authService.registerGuest(req.body);
    res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
    res.cookie(SESSION_HINT_COOKIE_NAME, '1', getSessionHintCookieOptions());
    res.status(201).json({
      data: user,
      meta: { token },
    });
  }),
);

authRouter.post(
  '/login',
  authRateLimiter,
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { user, token } = await authService.login(req.body);
    res.cookie(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
    res.cookie(SESSION_HINT_COOKIE_NAME, '1', getSessionHintCookieOptions());
    res.status(200).json({
      data: user,
      meta: { token },
    });
  }),
);

authRouter.post('/logout', (_req, res) => {
  res.clearCookie(SESSION_COOKIE_NAME, getClearSessionCookieOptions());
  res.clearCookie(SESSION_HINT_COOKIE_NAME, getClearSessionHintCookieOptions());
  res.status(200).json({
    data: { ok: true },
  });
});

authRouter.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) {
      throw new HttpError(401, 'UNAUTHORIZED', 'Authentication is required to access this resource.');
    }
    const user = await authService.getCurrentUser(req.user.id);
    res.status(200).json({ data: user });
  }),
);
