import rateLimit from 'express-rate-limit';
import { env } from '../config/env';

const WINDOW_MS = 15 * 60 * 1000;

function createLimiter(max: number, message: string) {
  return rateLimit({
    windowMs: WINDOW_MS,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => env.NODE_ENV === 'test',
    handler: (_req, res) => {
      const requestId = res.getHeader('X-Request-Id');
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message,
          ...(requestId ? { requestId: String(requestId) } : {}),
        },
      });
    },
  });
}

export const authRateLimiter = createLimiter(
  30,
  'Too many authentication attempts. Please try again in a few minutes.',
);

export const refreshRateLimiter = createLimiter(
  120,
  'Too many session refresh requests. Please try again shortly.',
);

export const bookingCreateRateLimiter = createLimiter(
  30,
  'Too many booking requests submitted. Please try again shortly.',
);

export const bookingLookupRateLimiter = createLimiter(
  40,
  'Too many booking lookup attempts. Please try again shortly.',
);

export const bookingAccessRateLimiter = createLimiter(
  120,
  'Too many booking requests. Please try again shortly.',
);
