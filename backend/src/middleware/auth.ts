import type { RequestHandler } from 'express';
import { env } from '../config/env';
import { HttpError } from '../utils/httpError';
import { verifyBookingToken, verifySessionToken } from '../utils/tokens';

export const SESSION_COOKIE_NAME = 'agh_session';
export const SESSION_HINT_COOKIE_NAME = 'agh_has_session';
export const SESSION_COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

export function getSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_COOKIE_MAX_AGE_MS,
  };
}

export function getSessionHintCookieOptions() {
  return {
    httpOnly: false,
    sameSite: 'lax' as const,
    secure: env.NODE_ENV === 'production',
    path: '/',
    maxAge: SESSION_COOKIE_MAX_AGE_MS,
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
  if (token) {
    const user = verifySessionToken(token);
    if (user) {
      req.user = user;
    }
  }

  next();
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
