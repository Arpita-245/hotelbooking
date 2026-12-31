import type { RequestHandler } from 'express';
import { env } from '../config/env';
import { pool } from '../db/pool';
import { HttpError } from '../utils/httpError';
import {
  REFRESH_SESSION_TTL_MS,
  verifyBookingToken,
  verifySessionToken,
} from '../utils/tokens';

export const SESSION_COOKIE_NAME = 'agh_session';
export const REFRESH_COOKIE_NAME = 'agh_refresh';
export const SESSION_HINT_COOKIE_NAME = 'agh_has_session';
export const SESSION_COOKIE_MAX_AGE_MS = 15 * 60 * 1000;

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_COOKIE_MAX_AGE_MS,
  };
}

export function getRefreshCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.NODE_ENV === 'production',
    path: '/api/auth',
    maxAge: REFRESH_SESSION_TTL_MS,
  };
}

export function getSessionHintCookieOptions() {
  return {
    httpOnly: false,
    sameSite: 'lax' as const,
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: REFRESH_SESSION_TTL_MS,
  };
}

export function getClearSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.NODE_ENV === 'production',
    path: '/',
  };
}

export function getClearRefreshCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.NODE_ENV === 'production',
    path: '/api/auth',
  };
}

export function getClearSessionHintCookieOptions() {
  return {
    httpOnly: false,
    sameSite: 'lax' as const,
    secure: env.NODE_ENV === 'production',
    path: '/',
  };
}

function extractBearerToken(authorizationHeader: string | undefined): string | null {
  if (!authorizationHeader) {
    return null;
  }
  const match = /^Bearer\s+(\S+)$/i.exec(authorizationHeader.trim());
  return match?.[1] ?? null;
}

export const attachSession: RequestHandler = (req, _res, next) => {
  const bearerToken = extractBearerToken(req.get('authorization'));
  const cookieToken =
    typeof req.cookies?.[SESSION_COOKIE_NAME] === 'string'
      ? req.cookies[SESSION_COOKIE_NAME]
      : null;

  const token = bearerToken ?? cookieToken;
  if (!token) {
    next();
    return;
  }

  const user = verifySessionToken(token);
  if (!user) {
    next();
    return;
  }

  if (!user.sessionId) {
    req.user = user;
    next();
    return;
  }

  // Enforce server-side session revocation & fresh user role/email
  pool
    .query<{ id: string; user_id: number; email: string; full_name: string; phone: string | null; role: 'guest' | 'admin' }>(
      `SELECT rs.id, u.id AS user_id, u.email, u.full_name, u.phone, u.role
       FROM refresh_sessions rs
       INNER JOIN users u ON u.id = rs.user_id
       WHERE rs.id = $1
         AND rs.revoked_at IS NULL
         AND rs.expires_at > NOW()
       LIMIT 1`,
      [user.sessionId],
    )
    .then((result) => {
      const row = result.rows[0];
      if (row && Number(row.user_id) === user.id) {
        req.user = {
          id: Number(row.user_id),
          email: row.email,
          fullName: row.full_name,
          phone: row.phone ?? null,
          role: row.role,
          sessionId: row.id,
        };
      }
      next();
    })
    .catch((err) => next(err));
};

export const readBookingToken: RequestHandler = (req, _res, next) => {
  const headerToken = req.get('x-booking-token');
  if (headerToken && headerToken.trim().length > 0) {
    const payload = verifyBookingToken(headerToken.trim());
    if (payload) {
      req.bookingToken = payload;
    }
  }

  next();
};

export const requireAuth: RequestHandler = (req, _res, next) => {
  if (!req.user) {
    next(new HttpError(401, 'UNAUTHORIZED', 'Authentication is required to access this resource.'));
    return;
  }
  next();
};

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (!req.user) {
    next(new HttpError(401, 'UNAUTHORIZED', 'Authentication is required to access this resource.'));
    return;
  }
  if (req.user.role !== 'admin') {
    next(new HttpError(403, 'FORBIDDEN', 'Administrator access is required.'));
    return;
  }
  next();
};
